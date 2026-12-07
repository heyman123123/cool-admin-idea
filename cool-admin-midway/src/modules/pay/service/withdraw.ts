import { Inject, Provide, Config } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayWithdrawEntity } from '../entity/withdraw';
import { PayOrderEntity } from '../entity/order';
import { PayLedgerService } from './ledger';
import { PayAccountService } from './account';
import { PayRiskService } from './risk';
import { ChannelRegistry } from './channel/registry';
import { PayChannelConfigService } from './channel/config';
import { genNo, nowStr } from './seq';

export interface ApplyWithdrawInput {
  merchantId: string;
  /** 出款金额（最小单位） */
  amount: string;
  /** 手续费（最小单位） */
  fee?: string;
  currency: string;
  requestNo: string;
  kycLevel?: number;
  riskHit?: number;
  remark?: string;
}

/**
 * 提现编排：申请冻结 → 审核 → 出款结算/驳回解冻。
 * 冻结与结算用不同 bizType，避免账本幂等键冲突。
 */
@Provide()
export class PayWithdrawService extends BaseService {
  @InjectEntityModel(PayWithdrawEntity)
  withdrawRepo: Repository<PayWithdrawEntity>;

  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  ledgerService: PayLedgerService;

  @Inject()
  accountService: PayAccountService;

  @Inject()
  riskService: PayRiskService;

  @Inject()
  registry: ChannelRegistry;

  @Inject()
  channelConfig: PayChannelConfigService;

  @Config('module.pay')
  payConfig: any;

  async apply(input: ApplyWithdrawInput): Promise<PayWithdrawEntity> {
    if (!input.requestNo) throw new CoolCommException('缺少请求号 requestNo');
    const exist = await this.orderRepo.findOne({
      where: { requestNo: input.requestNo },
    });
    if (exist) {
      return this.withdrawRepo.findOne({ where: { orderId: exist.id } });
    }
    const currency =
      input.currency || this.payConfig?.currency?.default || 'USD';
    const amount = BigInt(input.amount);
    const fee = BigInt(input.fee || '0');
    if (amount <= BigInt(0)) throw new CoolCommException('提现金额必须大于 0');
    const total = amount + fee;

    const orderNo = genNo('W');
    // 交易链路风控：命中黑名单/超单笔限额=拦截(1)；日/月累计超限=复核(2)
    const risk = await this.riskService.checkRisk({
      merchantId: input.merchantId,
      orderNo,
      amount: amount.toString(),
      currency,
      kycLevel: input.kycLevel,
    });
    if (risk.action === 1) {
      throw new CoolCommException(
        `风控拦截：${(risk.reasons || []).join('；')}`
      );
    }
    const riskHit = risk.hit ? 1 : 0;

    const order = await this.orderRepo.save({
      orderNo,
      bizNo: input.requestNo,
      merchantId: input.merchantId,
      type: 2,
      amount: amount.toString(),
      fee: fee.toString(),
      currency,
      status: 2,
      requestNo: input.requestNo,
      remark: input.remark,
    } as any);

    const manualThreshold = BigInt(
      this.payConfig?.withdraw?.manualReviewMinor || '100000'
    );
    const needReview =
      amount >= manualThreshold ||
      risk.action === 2 ||
      (input.riskHit || 0) === 1;
    const withdraw = await this.withdrawRepo.save({
      orderId: order.id,
      merchantId: input.merchantId,
      kycLevel: input.kycLevel || 0,
      riskHit,
      reviewStatus: needReview ? 1 : 2,
      reviewTime: needReview ? null : nowStr(),
      amount: amount.toString(),
      fee: fee.toString(),
      currency,
      status: 2,
      remark: input.remark,
    } as any);

    // 冻结：借 用户可用 / 贷 用户冻结（total）
    const userAvail = await this.accountService.ensureAccount(
      1,
      1,
      input.merchantId,
      currency
    );
    const userFrozen = await this.accountService.ensureAccount(
      2,
      1,
      input.merchantId,
      currency
    );
    const { voucherNo } = await this.ledgerService.post({
      bizType: 'withdraw_freeze',
      bizNo: orderNo,
      requestNo: input.requestNo,
      currency,
      remark: '提现冻结',
      entries: [
        { accountId: userAvail.id, direction: 1, amount: total.toString() },
        { accountId: userFrozen.id, direction: 2, amount: total.toString() },
      ],
    });
    await this.withdrawRepo.update(withdraw.id, {
      freezeVoucherId: (await this.voucherIdByNo(voucherNo)) || null,
    } as any);
    return this.withdrawRepo.findOne({ where: { id: withdraw.id } });
  }

  private async voucherIdByNo(voucherNo: string): Promise<number> {
    const v = await this.ledgerService.voucherRepo.findOne({
      where: { voucherNo },
    });
    return v ? v.id : 0;
  }

  async approve(id: number, reviewerId: string): Promise<PayWithdrawEntity> {
    const w = await this.withdrawRepo.findOne({ where: { id } });
    if (!w) throw new CoolCommException('提现单不存在');
    if (w.reviewStatus !== 1)
      throw new CoolCommException('该提现单无需审核或已审核');
    await this.withdrawRepo.update(id, {
      reviewStatus: 2,
      reviewerId,
      reviewTime: nowStr(),
    } as any);
    return this.withdrawRepo.findOne({ where: { id } });
  }

  async reject(id: number, reviewerId: string, remark?: string): Promise<void> {
    const w = await this.withdrawRepo.findOne({ where: { id } });
    if (!w) throw new CoolCommException('提现单不存在');
    if (w.reviewStatus === 3) return;
    const total = (BigInt(w.amount) + BigInt(w.fee || '0')).toString();
    const userAvail = await this.accountService.ensureAccount(
      1,
      1,
      w.merchantId,
      w.currency
    );
    const userFrozen = await this.accountService.ensureAccount(
      2,
      1,
      w.merchantId,
      w.currency
    );
    // 驳回解冻：借 用户冻结 / 贷 用户可用
    await this.ledgerService.post({
      bizType: 'withdraw_reject',
      bizNo: `REJ${w.id}`,
      currency: w.currency,
      remark: '提现驳回解冻',
      entries: [
        { accountId: userFrozen.id, direction: 1, amount: total },
        { accountId: userAvail.id, direction: 2, amount: total },
      ],
    });
    await this.withdrawRepo.update(id, {
      reviewStatus: 3,
      reviewerId,
      reviewTime: nowStr(),
      status: 5,
      remark: remark || w.remark,
    } as any);
    await this.orderRepo.update(w.orderId, { status: 5 } as any);
  }

  /** 审核通过后出款：成功记账（冻结 → 在途 + 手续费收入）；失败不解冻（待人工） */
  async payout(id: number): Promise<PayWithdrawEntity> {
    const w = await this.withdrawRepo.findOne({ where: { id } });
    if (!w) throw new CoolCommException('提现单不存在');
    if (w.reviewStatus !== 2) throw new CoolCommException('提现单未通过审核');
    if (w.status === 3) return w;

    const order = await this.orderRepo.findOne({ where: { id: w.orderId } });
    const channels = await this.channelConfig.listEnabled();
    const selected = await this.registry.pick(channels);
    if (!selected) throw new CoolCommException('无可用出款渠道');
    const adapter = this.registry.get(selected.code);

    let res;
    try {
      res = await adapter.payout(
        {
          withdrawNo: order ? order.orderNo : `W${w.id}`,
          channelOrderNo: w.channelOrderNo,
          amount: w.amount,
          currency: w.currency,
        },
        selected
      );
      await this.registry.recordSuccess(selected.channelId);
    } catch (err) {
      await this.registry.recordFailure(selected.channelId);
      await this.withdrawRepo.update(id, { status: 4 } as any);
      await this.orderRepo.update(w.orderId, { status: 4 } as any);
      throw err;
    }

    if (res.status !== 'SUCCESS') {
      // 处理中：记录渠道号，等待回调/查单
      await this.withdrawRepo.update(id, {
        channelOrderNo: res.channelPayoutNo || w.channelOrderNo,
      } as any);
      return this.withdrawRepo.findOne({ where: { id } });
    }
    await this.settleSuccess(w, res.channelPayoutNo);
    return this.withdrawRepo.findOne({ where: { id } });
  }

  /** 出款成功记账 */
  async settleSuccess(
    w: PayWithdrawEntity,
    channelPayoutNo?: string
  ): Promise<void> {
    const amount = BigInt(w.amount);
    const fee = BigInt(w.fee || '0');
    const total = amount + fee;
    const userFrozen = await this.accountService.ensureAccount(
      2,
      1,
      w.merchantId,
      w.currency
    );
    const inTransit = await this.accountService.ensureAccount(
      3,
      3,
      '0',
      w.currency
    );
    const feeIncome = await this.accountService.ensureAccount(
      4,
      3,
      '0',
      w.currency
    );
    const entries: any[] = [
      { accountId: userFrozen.id, direction: 1, amount: total.toString() },
      { accountId: inTransit.id, direction: 2, amount: amount.toString() },
    ];
    if (fee > BigInt(0)) {
      entries.push({
        accountId: feeIncome.id,
        direction: 2,
        amount: fee.toString(),
      });
    }
    const { voucherNo } = await this.ledgerService.post({
      bizType: 'withdraw_settle',
      bizNo: `SET${w.id}`,
      currency: w.currency,
      remark: '提现出款结算',
      entries,
    });
    await this.withdrawRepo.update(w.id, {
      status: 3,
      channelOrderNo: channelPayoutNo || w.channelOrderNo,
      settleVoucherId: (await this.voucherIdByNo(voucherNo)) || null,
    } as any);
    await this.orderRepo.update(w.orderId, {
      status: 3,
      paidAt: nowStr(),
    } as any);
  }
}
