import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { Config } from '@midwayjs/core';
import { PayOrderEntity } from '../entity/order';
import { PayLedgerService } from './ledger';
import { PayAccountService } from './account';
import { PayRiskService } from './risk';
import { ChannelRegistry } from './channel/registry';
import { PayChannelConfigService } from './channel/config';
import { calcFee } from './money';
import { genNo, nowStr } from './seq';

export interface CreateDepositInput {
  merchantId: string;
  /** 金额，最小单位字符串 */
  amount: string;
  currency: string;
  requestNo: string;
  subject?: string;
  returnUrl?: string;
  notifyUrl: string;
}

/**
 * 充值编排：下单 + 支付成功记账（渠道在途 → 商户可用 + 手续费收入）
 * 只编排，不直接写账（唯一入口 LedgerService）。
 */
@Provide()
export class PayDepositService extends BaseService {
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

  async createDeposit(input: CreateDepositInput): Promise<PayOrderEntity> {
    if (!input.requestNo) throw new CoolCommException('缺少请求号 requestNo');
    const exist = await this.orderRepo.findOne({
      where: { requestNo: input.requestNo },
    });
    if (exist) return exist; // 请求层幂等

    const currency =
      input.currency || this.payConfig?.currency?.default || 'USD';
    // 交易链路风控：命中黑名单/超单笔限额=拦截(1) 直接拒绝
    const risk = await this.riskService.checkRisk({
      merchantId: input.merchantId,
      amount: String(input.amount),
      currency,
    });
    if (risk.action === 1) {
      throw new CoolCommException(
        `风控拦截：${(risk.reasons || []).join('；')}`
      );
    }
    const channels = (await this.channelConfig.listEnabled()).filter(
      c => !c.supportCurrency || c.supportCurrency.includes(currency)
    );
    const selected = await this.registry.pick(channels);
    if (!selected) throw new CoolCommException('无可用支付渠道');
    const adapter = this.registry.get(selected.code);

    const rateBp = selected.feeConfig?.rateBp || 0;
    const fee = calcFee(input.amount, rateBp);
    const orderNo = genNo('D');

    const order = await this.orderRepo.save({
      orderNo,
      bizNo: input.requestNo,
      merchantId: input.merchantId,
      type: 1,
      amount: String(input.amount),
      fee,
      currency,
      channelCode: selected.code,
      status: 1,
      requestNo: input.requestNo,
      remark: input.subject,
    } as any);

    let checkout;
    try {
      checkout = await adapter.createCheckout(
        {
          orderNo,
          amount: String(input.amount),
          currency,
          subject: input.subject,
          notifyUrl: input.notifyUrl,
          returnUrl: input.returnUrl,
        },
        selected
      );
      await this.registry.recordSuccess(selected.channelId);
    } catch (err) {
      await this.registry.recordFailure(
        selected.channelId,
        this.payConfig?.channel?.circuitBreakerFails || 5,
        this.payConfig?.channel?.circuitBreakerTtl || 60
      );
      await this.orderRepo.update(order.id, { status: 4 } as any);
      throw err;
    }

    await this.orderRepo.update(order.id, {
      payUrl: checkout.checkoutUrl,
      channelOrderNo: checkout.channelOrderNo,
      status: 2,
      extra: JSON.stringify(checkout.raw || {}),
    } as any);
    return this.orderRepo.findOne({ where: { id: order.id } });
  }

  /** 支付成功记账（幂等：账本层按 bizType:bizNo 只出一张凭证） */
  async confirmPaid(
    orderNo: string,
    channelOrderNo?: string,
    paidAt?: number
  ): Promise<{ voucherNo?: string }> {
    const order = await this.orderRepo.findOne({ where: { orderNo } });
    if (!order) throw new CoolCommException(`订单不存在: ${orderNo}`);
    if (order.status === 3) {
      const v = await this.ledgerService.findByBiz('deposit', orderNo);
      return { voucherNo: v?.[0]?.voucherNo };
    }
    const currency = order.currency;
    const amount = BigInt(order.amount);
    const fee = BigInt(order.fee || '0');
    const net = amount - fee;
    if (net <= BigInt(0))
      throw new CoolCommException('订单金额不足以覆盖手续费');

    const inTransit = await this.accountService.ensureAccount(
      3,
      3,
      '0',
      currency
    );
    const userAvail = await this.accountService.ensureAccount(
      1,
      1,
      order.merchantId,
      currency
    );
    const feeIncome = await this.accountService.ensureAccount(
      4,
      3,
      '0',
      currency
    );

    const entries: any[] = [
      { accountId: inTransit.id, direction: 1, amount: amount.toString() },
      { accountId: userAvail.id, direction: 2, amount: net.toString() },
    ];
    if (fee > BigInt(0)) {
      entries.push({
        accountId: feeIncome.id,
        direction: 2,
        amount: fee.toString(),
      });
    }

    const { voucherNo } = await this.ledgerService.post({
      bizType: 'deposit',
      bizNo: order.orderNo,
      requestNo: order.requestNo,
      currency,
      remark: '充值成功',
      entries,
    });

    await this.orderRepo.update(order.id, {
      status: 3,
      channelOrderNo: channelOrderNo || order.channelOrderNo,
      paidAt: paidAt ? new Date(paidAt).toISOString() : nowStr(),
    } as any);
    return { voucherNo };
  }

  /** 主动查单同步：以渠道查询结果为准 */
  async querySync(orderNo: string): Promise<{ status: number }> {
    const order = await this.orderRepo.findOne({ where: { orderNo } });
    if (!order) throw new CoolCommException(`订单不存在: ${orderNo}`);
    if (!order.channelCode) throw new CoolCommException('订单无渠道信息');
    const cfg = await this.channelConfig.byCode(order.channelCode);
    const adapter = this.registry.get(order.channelCode);
    const res = await adapter.queryOrder(
      order.channelOrderNo,
      order.orderNo,
      cfg
    );
    if (res.status === 'SUCCESS') {
      await this.confirmPaid(orderNo, res.channelOrderNo, res.paidAt);
      return { status: 3 };
    }
    if (res.status === 'FAILED' || res.status === 'CLOSED') {
      await this.orderRepo.update(order.id, { status: 4 } as any);
      return { status: 4 };
    }
    return { status: order.status };
  }
}
