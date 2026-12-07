import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PaySplitRuleEntity } from '../entity/split_rule';
import { PaySplitRuleItemEntity } from '../entity/split_rule_item';
import { PaySplitRecordEntity } from '../entity/split_record';
import { PayOrderEntity } from '../entity/order';
import { PayLedgerService } from './ledger';
import { PayAccountService } from './account';
import { genNo } from './seq';

export interface SplitItemInput {
  receiverId: string;
  receiverName?: string;
  /** 1比例（value=万分比bp） 2固定额（value=最小单位） */
  method: number;
  value: number;
  priority?: number;
}

/** 分账规则合计校验（纯函数）：比例规则合计必须=10000bp；存在固定额时比例部分应 <10000 */
export function validateSplitItems(items: SplitItemInput[]): {
  valid: boolean;
  ratioBpTotal: number;
  diffBp: number;
  hasFixed: boolean;
  message: string;
} {
  let ratioBpTotal = 0;
  let hasFixed = false;
  for (const it of items || []) {
    if (it.method === 1) ratioBpTotal += Number(it.value || 0);
    else hasFixed = true;
  }
  const diffBp = 10000 - ratioBpTotal;
  let valid = true;
  let message = '';
  if (!items || items.length === 0) {
    valid = false;
    message = '分账明细不能为空';
  } else if (!hasFixed && ratioBpTotal !== 10000) {
    valid = false;
    message = `比例合计 ${ratioBpTotal}bp，差额 ${diffBp}bp，必须等于 10000bp`;
  } else if (hasFixed && ratioBpTotal > 10000) {
    valid = false;
    message = `比例合计超过 10000bp（${ratioBpTotal}bp）`;
  }
  return { valid, ratioBpTotal, diffBp, hasFixed, message };
}

/**
 * 分账金额分配（纯函数）：Σ 必须=订单金额，余数归最高优先级收款方。
 */
export function computeSplitAllocation(
  amountMinor: string,
  items: SplitItemInput[]
): { receiverId: string; amount: string }[] {
  const amt = BigInt(String(amountMinor));
  if (amt <= BigInt(0)) throw new CoolCommException('分账金额必须大于 0');
  if (!items || items.length === 0)
    throw new CoolCommException('分账明细不能为空');
  let sum = BigInt(0);
  const alloc = items.map(it => {
    const v = BigInt(String(it.value || 0));
    const part = it.method === 1 ? (amt * v) / BigInt(10000) : v;
    sum += part;
    return {
      receiverId: it.receiverId,
      amount: part,
      priority: it.priority || 0,
    };
  });
  if (sum > amt) {
    throw new CoolCommException(
      `分账合计 ${sum.toString()} 超过订单金额 ${amt.toString()}`
    );
  }
  const remainder = amt - sum;
  if (remainder > BigInt(0)) {
    let top = alloc[0];
    for (const a of alloc) {
      if (a.priority > top.priority) top = a;
    }
    top.amount += remainder;
  }
  return alloc.map(a => ({
    receiverId: a.receiverId,
    amount: a.amount.toString(),
  }));
}

/** 分账编排：规则读写 + 执行分账记账 */
@Provide()
export class PaySplitService extends BaseService {
  @InjectEntityModel(PaySplitRuleEntity)
  ruleRepo: Repository<PaySplitRuleEntity>;

  @InjectEntityModel(PaySplitRuleItemEntity)
  itemRepo: Repository<PaySplitRuleItemEntity>;

  @InjectEntityModel(PaySplitRecordEntity)
  recordRepo: Repository<PaySplitRecordEntity>;

  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  ledgerService: PayLedgerService;

  @Inject()
  accountService: PayAccountService;

  async getRuleWithItems(ruleId: number) {
    const rule = await this.ruleRepo.findOne({ where: { id: ruleId } });
    const items = await this.itemRepo.find({ where: { ruleId } });
    return { rule, items };
  }

  async createRule(
    rule: Partial<PaySplitRuleEntity>,
    items: SplitItemInput[]
  ): Promise<PaySplitRuleEntity> {
    const v = validateSplitItems(items);
    if (!v.valid) throw new CoolCommException(v.message);
    const saved = await this.ruleRepo.save({
      ruleNo: rule.ruleNo || genNo('SR'),
      name: rule.name,
      scopeType: rule.scopeType || 1,
      scopeId: rule.scopeId,
      status: rule.status ?? 1,
      priority: rule.priority || 0,
      remark: rule.remark,
    } as any);
    await this.saveItems(saved.id, items);
    return saved;
  }

  async updateRuleItems(
    ruleId: number,
    items: SplitItemInput[]
  ): Promise<void> {
    const v = validateSplitItems(items);
    if (!v.valid) throw new CoolCommException(v.message);
    await this.itemRepo.delete({ ruleId });
    await this.saveItems(ruleId, items);
  }

  private async saveItems(ruleId: number, items: SplitItemInput[]) {
    for (const it of items) {
      await this.itemRepo.insert({
        ruleId,
        receiverId: it.receiverId,
        receiverName: it.receiverName,
        method: it.method,
        value: it.value,
        priority: it.priority || 0,
      } as any);
    }
  }

  /** 执行分账：写分账记录 + 记账（借 商户可用 / 贷 各收款方分账应付） */
  async executeSplit(input: {
    orderId: number;
    ruleId?: number;
    items?: SplitItemInput[];
  }): Promise<PaySplitRecordEntity[]> {
    const order = await this.orderRepo.findOne({
      where: { id: input.orderId },
    });
    if (!order) throw new CoolCommException('订单不存在');

    let items = input.items;
    let ruleId = input.ruleId;
    if (!items && ruleId) {
      const r = await this.getRuleWithItems(ruleId);
      items = (r.items || []).map(i => ({
        receiverId: i.receiverId,
        method: i.method,
        value: i.value,
        priority: i.priority,
      }));
    }
    if (!items || items.length === 0)
      throw new CoolCommException('缺少分账明细');

    const alloc = computeSplitAllocation(order.amount, items);
    const currency = order.currency;

    const records: PaySplitRecordEntity[] = [];
    for (const a of alloc) {
      const rec = await this.recordRepo.save({
        orderId: order.id,
        orderNo: order.orderNo,
        ruleId: ruleId || null,
        receiverId: a.receiverId,
        amount: a.amount,
        currency,
        settleStatus: 1,
      } as any);
      records.push(rec);
    }

    const userAvail = await this.accountService.ensureAccount(
      1,
      1,
      order.merchantId,
      currency
    );
    const entries: any[] = [
      { accountId: userAvail.id, direction: 1, amount: order.amount },
    ];
    for (const a of alloc) {
      const payable = await this.accountService.ensureAccount(
        5,
        3,
        a.receiverId,
        currency
      );
      entries.push({ accountId: payable.id, direction: 2, amount: a.amount });
    }
    await this.ledgerService.post({
      bizType: 'split',
      bizNo: order.orderNo,
      currency,
      remark: '订单分账',
      entries,
    });
    return records;
  }
}
