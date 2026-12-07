import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { PaySettlementEntity } from '../entity/settlement';
import { PaySettlementItemEntity } from '../entity/settlement_item';
import { PaySplitRecordEntity } from '../entity/split_record';
import { PayLedgerService } from './ledger';
import { PayAccountService } from './account';
import { genNo, nowStr } from './seq';

/**
 * 结算编排：汇总分账 → 结算单 → 结算确认（应付→待付）→ 打款完成（待付→在途）
 */
@Provide()
export class PaySettlementService extends BaseService {
  @InjectEntityModel(PaySettlementEntity)
  settlementRepo: Repository<PaySettlementEntity>;

  @InjectEntityModel(PaySettlementItemEntity)
  itemRepo: Repository<PaySettlementItemEntity>;

  @InjectEntityModel(PaySplitRecordEntity)
  splitRepo: Repository<PaySplitRecordEntity>;

  @Inject()
  ledgerService: PayLedgerService;

  @Inject()
  accountService: PayAccountService;

  async createSettlement(input: {
    receiverId: string;
    receiverName?: string;
    periodStart: string;
    periodEnd: string;
    currency: string;
  }): Promise<PaySettlementEntity> {
    // 未纳入任何结算单、待结算的分账记录
    const records = await this.splitRepo.find({
      where: {
        receiverId: input.receiverId,
        currency: input.currency,
        settleStatus: 1,
        settlementId: IsNull(),
      },
    });
    if (!records.length)
      throw new CoolCommException('该收款方在该账期无待结算分账');
    let total = BigInt(0);
    for (const r of records) total += BigInt(r.amount);

    const head = await this.settlementRepo.save({
      settlementNo: genNo('ST'),
      receiverId: input.receiverId,
      receiverName: input.receiverName,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      currency: input.currency,
      receivable: total.toString(),
      settled: '0',
      pending: total.toString(),
      fee: '0',
      status: 1,
    } as any);

    for (const r of records) {
      await this.itemRepo.insert({
        settlementId: head.id,
        splitRecordId: r.id,
        amount: r.amount,
      } as any);
      await this.splitRepo.update(r.id, { settlementId: head.id } as any);
    }
    return head;
  }

  /** 结算确认：借 分账应付 / 贷 结算待付 */
  async confirm(id: number): Promise<PaySettlementEntity> {
    const head = await this.settlementRepo.findOne({ where: { id } });
    if (!head) throw new CoolCommException('结算单不存在');
    if (head.status !== 1) throw new CoolCommException('结算单状态不允许确认');
    const pending = BigInt(head.pending);
    if (pending <= BigInt(0)) throw new CoolCommException('待结算金额为 0');

    const payable = await this.accountService.ensureAccount(
      5,
      3,
      head.receiverId,
      head.currency
    );
    const toPay = await this.accountService.ensureAccount(
      6,
      3,
      head.receiverId,
      head.currency
    );
    await this.ledgerService.post({
      bizType: 'settlement_confirm',
      bizNo: `CFM${head.id}`,
      currency: head.currency,
      remark: '结算确认',
      entries: [
        { accountId: payable.id, direction: 1, amount: pending.toString() },
        { accountId: toPay.id, direction: 2, amount: pending.toString() },
      ],
    });
    await this.settlementRepo.update(id, { status: 2 } as any);
    return this.settlementRepo.findOne({ where: { id } });
  }

  /** 打款完成：借 结算待付 / 贷 渠道在途资产；分账记录置为已结算 */
  async payout(id: number): Promise<PaySettlementEntity> {
    const head = await this.settlementRepo.findOne({ where: { id } });
    if (!head) throw new CoolCommException('结算单不存在');
    if (head.status !== 2) throw new CoolCommException('结算单需先确认');
    const pending = BigInt(head.pending);
    if (pending <= BigInt(0)) throw new CoolCommException('待结算金额为 0');

    const toPay = await this.accountService.ensureAccount(
      6,
      3,
      head.receiverId,
      head.currency
    );
    const inTransit = await this.accountService.ensureAccount(
      3,
      3,
      '0',
      head.currency
    );
    await this.ledgerService.post({
      bizType: 'settlement_payout',
      bizNo: `PAY${head.id}`,
      currency: head.currency,
      remark: '结算打款完成',
      entries: [
        { accountId: toPay.id, direction: 1, amount: pending.toString() },
        { accountId: inTransit.id, direction: 2, amount: pending.toString() },
      ],
    });

    const items = await this.itemRepo.find({ where: { settlementId: id } });
    for (const it of items) {
      await this.splitRepo.update(it.splitRecordId, { settleStatus: 2 } as any);
    }
    await this.settlementRepo.update(id, {
      status: 3,
      settled: (BigInt(head.settled) + pending).toString(),
      pending: '0',
    } as any);
    return this.settlementRepo.findOne({ where: { id } });
  }

  async listItems(id: number) {
    return this.itemRepo.find({ where: { settlementId: id } });
  }

  /** 结算单导出：按收款方与账期拉取结算单，供管理端导出 CSV */
  async exportData(query: {
    receiverId?: string;
    periodStart?: string;
    periodEnd?: string;
    currency?: string;
  }): Promise<PaySettlementEntity[]> {
    const where: any = {};
    if (query.receiverId) where.receiverId = query.receiverId;
    if (query.currency) where.currency = query.currency;
    const rows = await this.settlementRepo.find({
      where,
      order: { id: 'DESC' },
    });
    return rows.filter(
      r =>
        (!query.periodStart || String(r.periodStart) >= query.periodStart) &&
        (!query.periodEnd || String(r.periodEnd) <= query.periodEnd)
    );
  }
}
