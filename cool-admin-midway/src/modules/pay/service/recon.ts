import { Inject, Provide, Config } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayReconBatchEntity } from '../entity/recon_batch';
import { PayReconBillEntity } from '../entity/recon_bill';
import { PayReconDiffEntity } from '../entity/recon_diff';
import { PayOrderEntity } from '../entity/order';
import { PayAuditService } from './audit';
import { PayLedgerService } from './ledger';
import { PayAccountService } from './account';
import { genNo, nowStr } from './seq';

export interface BillInput {
  channelOrderNo: string;
  orderNo?: string;
  type?: string;
  amount: string;
  fee?: string;
  currency?: string;
  tradeTime?: string;
  raw?: any;
}

/** 匹配率（万分比） */
export function computeMatchRate(matched: number, total: number): number {
  if (!total) return 0;
  return Math.round((matched * 10000) / total);
}

/**
 * 对账编排：拉单入库 → 逐笔匹配 → 差错池 → 日终试算平衡
 */
@Provide()
export class PayReconService extends BaseService {
  @InjectEntityModel(PayReconBatchEntity)
  batchRepo: Repository<PayReconBatchEntity>;

  @InjectEntityModel(PayReconBillEntity)
  billRepo: Repository<PayReconBillEntity>;

  @InjectEntityModel(PayReconDiffEntity)
  diffRepo: Repository<PayReconDiffEntity>;

  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  auditService: PayAuditService;

  @Inject()
  ledgerService: PayLedgerService;

  @Inject()
  accountService: PayAccountService;

  @Config('module.pay')
  payConfig: any;

  async importBill(input: {
    channelCode: string;
    billDate: string;
    bills: BillInput[];
    batchNo?: string;
  }): Promise<PayReconBatchEntity> {
    if (!input.bills || !input.bills.length) {
      throw new CoolCommException('账单不能为空');
    }
    const batch = await this.batchRepo.save({
      batchNo: input.batchNo || genNo('RC'),
      channelCode: input.channelCode,
      billDate: input.billDate,
      totalCount: input.bills.length,
      matchedCount: 0,
      diffCount: 0,
      matchRate: 0,
      status: 1,
    } as any);
    for (const b of input.bills) {
      await this.billRepo.insert({
        batchId: batch.id,
        channelOrderNo: b.channelOrderNo,
        orderNo: b.orderNo,
        type: b.type,
        amount: String(b.amount || '0'),
        fee: String(b.fee || '0'),
        currency: b.currency,
        tradeTime: b.tradeTime,
        raw: b.raw ? JSON.stringify(b.raw) : null,
      } as any);
    }
    await this.match(batch.id);
    return this.batchRepo.findOne({ where: { id: batch.id } });
  }

  /** 匹配：内部有渠道无 / 渠道有内部无 / 金额不一致 */
  async match(batchId: number): Promise<PayReconBatchEntity> {
    const batch = await this.batchRepo.findOne({ where: { id: batchId } });
    if (!batch) throw new CoolCommException('批次不存在');
    const bills = await this.billRepo.find({ where: { batchId } });
    await this.diffRepo.delete({ batchId });

    let matched = 0;
    let diff = 0;
    const matchedOrderIds = new Set<number>();

    for (const bill of bills) {
      let order: PayOrderEntity = null;
      if (bill.orderNo) {
        order = await this.orderRepo.findOne({
          where: { orderNo: bill.orderNo },
        });
      }
      if (!order && bill.channelOrderNo) {
        order = await this.orderRepo.findOne({
          where: { channelOrderNo: bill.channelOrderNo },
        });
      }
      if (!order) {
        // 渠道有内部无
        await this.insertDiff(
          batchId,
          2,
          null,
          bill.channelOrderNo,
          '0',
          bill.amount
        );
        diff++;
        continue;
      }
      matchedOrderIds.add(order.id);
      if (BigInt(order.amount) !== BigInt(bill.amount)) {
        const d = BigInt(order.amount) - BigInt(bill.amount);
        await this.insertDiff(
          batchId,
          3,
          order.orderNo,
          bill.channelOrderNo,
          order.amount,
          bill.amount,
          d
        );
        diff++;
      } else {
        matched++;
      }
    }

    // 内部有渠道无：同渠道、同账单日、未在账单中出现的订单
    const start = `${batch.billDate} 00:00:00`;
    const end = `${batch.billDate} 23:59:59`;
    const internalOrders = await this.orderRepo
      .createQueryBuilder('o')
      .where('o.channelCode = :code', { code: batch.channelCode })
      .andWhere('o.status = 3')
      .andWhere('o.createTime BETWEEN :start AND :end', { start, end })
      .getMany();
    for (const o of internalOrders) {
      if (matchedOrderIds.has(o.id)) continue;
      const inBill = bills.some(
        b => b.orderNo === o.orderNo || b.channelOrderNo === o.channelOrderNo
      );
      if (inBill) continue;
      await this.insertDiff(
        batchId,
        1,
        o.orderNo,
        o.channelOrderNo,
        o.amount,
        '0'
      );
      diff++;
    }

    const rate = computeMatchRate(matched, bills.length);
    await this.batchRepo.update(batchId, {
      matchedCount: matched,
      diffCount: diff,
      matchRate: rate,
      status: diff > 0 ? 3 : 2,
    } as any);
    return this.batchRepo.findOne({ where: { id: batchId } });
  }

  private async insertDiff(
    batchId: number,
    diffType: number,
    orderNo: string | null,
    channelOrderNo: string | null,
    platformAmount: string,
    channelAmount: string,
    diffAmount?: bigint
  ) {
    const d =
      diffAmount !== undefined
        ? diffAmount
        : BigInt(platformAmount) - BigInt(channelAmount);
    await this.diffRepo.insert({
      batchId,
      diffType,
      orderNo,
      channelOrderNo,
      platformAmount,
      channelAmount,
      diffAmount: d.toString(),
      handleStatus: 1,
    } as any);
    return d;
  }

  /** 日终试算平衡：Σ借 = Σ贷 */
  async dailyTrialBalance(date?: string): Promise<{
    totalDebit: string;
    totalCredit: string;
    balanced: boolean;
  }> {
    const manager = this.getOrmManager();
    let sql = 'SELECT e.direction as d, SUM(e.amount) as t FROM pay_entry e';
    const params: any[] = [];
    if (date) {
      sql +=
        ' JOIN pay_voucher v ON v.id = e.voucherId WHERE DATE(v.createTime) = ?';
      params.push(date);
    }
    sql += ' GROUP BY e.direction';
    const rows: any[] = await manager.query(sql, params);
    let debit = BigInt(0);
    let credit = BigInt(0);
    for (const r of rows) {
      if (Number(r.d) === 1) debit += BigInt(r.t || 0);
      if (Number(r.d) === 2) credit += BigInt(r.t || 0);
    }
    return {
      totalDebit: debit.toString(),
      totalCredit: credit.toString(),
      balanced: debit === credit,
    };
  }

  async listDiffs(batchId: number) {
    return this.diffRepo.find({ where: { batchId }, order: { id: 'ASC' } });
  }

  /** 差错处理：补单/冲正/挂账 */
  async handleDiff(input: {
    id: number;
    handleStatus: number;
    handleType: string;
    handlerId: string;
    remark?: string;
  }): Promise<PayReconDiffEntity> {
    const d = await this.diffRepo.findOne({ where: { id: input.id } });
    if (!d) throw new CoolCommException('差错记录不存在');
    if (d.handleStatus !== 1) throw new CoolCommException('该差错已处理');
    await this.diffRepo.update(input.id, {
      handleStatus: input.handleStatus,
      handleType: input.handleType,
      handlerId: input.handlerId,
      handleTime: nowStr(),
      remark: input.remark,
    } as any);
    // 补单/冲正生成「差错调整」凭证（原凭证不改，仅新增调整凭证）
    d.handleType = input.handleType;
    d.handleStatus = input.handleStatus;
    await this.postAdjustVoucher(d);
    await this.auditService.record({
      action: 'recon_diff_handle',
      targetType: 'recon_diff',
      targetId: input.id,
      before: { handleStatus: 1 },
      after: { handleStatus: input.handleStatus, handleType: input.handleType },
      operatorId: input.handlerId,
    });
    return this.diffRepo.findOne({ where: { id: input.id } });
  }

  /**
   * 差错调整凭证：补单（渠道有内部无）记在途资产；冲正（金额不一致）按差额
   * 调整在途与平台自有。原凭证不改，只新增 bizType=recon_adjust 的调整凭证，
   * 由账本层按 bizType:bizNo 幂等，重复调用不会重复记账。
   */
  private async postAdjustVoucher(
    d: PayReconDiffEntity
  ): Promise<{ voucherNo?: string }> {
    const isReissue = Number(d.handleStatus) === 2;
    const isReverse = Number(d.handleStatus) === 3;
    if (!isReissue && !isReverse) return {}; // 挂账(4)等不记账

    const currency = this.payConfig?.currency?.default || 'USD';
    const inTransit = await this.accountService.ensureAccount(
      3,
      3,
      '0',
      currency
    );
    const platform = await this.accountService.ensureAccount(
      7,
      3,
      '0',
      currency
    );

    let entries: any[];
    let amountStr: string;
    if (isReissue) {
      // 渠道有内部无：补记渠道在途资产，对方科目为平台自有
      amountStr = String(d.channelAmount || '0');
      if (BigInt(amountStr) <= BigInt(0)) return {};
      entries = [
        { accountId: inTransit.id, direction: 1, amount: amountStr },
        { accountId: platform.id, direction: 2, amount: amountStr },
      ];
    } else {
      // 冲正：按差额方向调整在途与平台自有
      const diff = BigInt(String(d.diffAmount || '0'));
      if (diff === BigInt(0)) return {};
      const abs = (diff < BigInt(0) ? -diff : diff).toString();
      amountStr = abs;
      entries =
        diff > BigInt(0)
          ? [
              { accountId: platform.id, direction: 1, amount: abs },
              { accountId: inTransit.id, direction: 2, amount: abs },
            ]
          : [
              { accountId: inTransit.id, direction: 1, amount: abs },
              { accountId: platform.id, direction: 2, amount: abs },
            ];
    }

    const { voucherNo } = await this.ledgerService.post({
      bizType: 'recon_adjust',
      bizNo: `DIFF${d.id}`,
      currency,
      remark: `对账差错调整(${isReissue ? '补单' : '冲正'}):${amountStr}`,
      entries,
    });
    return { voucherNo };
  }
}
