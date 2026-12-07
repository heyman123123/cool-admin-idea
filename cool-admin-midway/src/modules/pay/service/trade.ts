import { Inject, Provide, Config } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayOrderEntity } from '../entity/order';
import { PayLedgerService } from './ledger';
import { PayAccountService } from './account';
import { genNo } from './seq';

export interface RefundInput {
  merchantId?: string;
  /** 原充值订单号 */
  orderNo: string;
  /** 退款金额（最小单位，缺省=原订单金额） */
  amount?: string;
  requestNo: string;
  reason?: string;
}

export interface TransferInput {
  fromMerchantId: string;
  toMerchantId: string;
  amount: string;
  currency: string;
  requestNo: string;
  remark?: string;
}

/**
 * 退款 / 转账编排（订单类型 3/4）：
 * 只编排，不直接改余额，统一走 PayLedgerService 复式记账。
 */
@Provide()
export class PayTradeService extends BaseService {
  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  ledgerService: PayLedgerService;

  @Inject()
  accountService: PayAccountService;

  @Config('module.pay')
  payConfig: any;

  /** 退款：借 商户可用（减余额）/ 贷 渠道在途（资金退出），原订单不变 */
  async refund(input: RefundInput): Promise<PayOrderEntity> {
    if (!input.requestNo) throw new CoolCommException('缺少请求号 requestNo');
    if (!input.orderNo) throw new CoolCommException('缺少原订单号 orderNo');
    const exist = await this.orderRepo.findOne({
      where: { requestNo: input.requestNo },
    });
    if (exist) return exist; // 请求层幂等

    const orig = await this.orderRepo.findOne({
      where: { orderNo: input.orderNo },
    });
    if (!orig) throw new CoolCommException(`原订单不存在: ${input.orderNo}`);
    if (orig.type !== 1) throw new CoolCommException('仅充值订单可退款');
    if (orig.status !== 3)
      throw new CoolCommException('原订单未支付成功，不可退款');

    const currency = orig.currency;
    const amount = BigInt(input.amount || orig.amount);
    if (amount <= BigInt(0)) throw new CoolCommException('退款金额必须大于 0');
    if (amount > BigInt(orig.amount))
      throw new CoolCommException('退款金额超过原订单金额');

    const orderNo = genNo('R');
    const order = await this.orderRepo.save({
      orderNo,
      bizNo: input.requestNo,
      merchantId: orig.merchantId,
      type: 3,
      amount: amount.toString(),
      fee: '0',
      currency,
      status: 3,
      requestNo: input.requestNo,
      remark: input.reason,
    } as any);

    const userAvail = await this.accountService.ensureAccount(
      1,
      1,
      orig.merchantId,
      currency
    );
    const inTransit = await this.accountService.ensureAccount(
      3,
      3,
      '0',
      currency
    );
    await this.ledgerService.post({
      bizType: 'refund',
      bizNo: order.orderNo,
      requestNo: input.requestNo,
      currency,
      remark: '订单退款',
      entries: [
        { accountId: userAvail.id, direction: 1, amount: amount.toString() },
        { accountId: inTransit.id, direction: 2, amount: amount.toString() },
      ],
    });
    return this.orderRepo.findOne({ where: { id: order.id } });
  }

  /** 转账：借 转出商户可用 / 贷 转入商户可用 */
  async transfer(input: TransferInput): Promise<PayOrderEntity> {
    if (!input.requestNo) throw new CoolCommException('缺少请求号 requestNo');
    if (!input.toMerchantId)
      throw new CoolCommException('缺少收款商户 toMerchantId');
    const exist = await this.orderRepo.findOne({
      where: { requestNo: input.requestNo },
    });
    if (exist) return exist; // 请求层幂等

    const currency =
      input.currency || this.payConfig?.currency?.default || 'USD';
    const amount = BigInt(input.amount);
    if (amount <= BigInt(0)) throw new CoolCommException('转账金额必须大于 0');

    const orderNo = genNo('T');
    const order = await this.orderRepo.save({
      orderNo,
      bizNo: input.requestNo,
      merchantId: input.fromMerchantId,
      type: 4,
      amount: amount.toString(),
      fee: '0',
      currency,
      status: 3,
      requestNo: input.requestNo,
      remark: input.remark,
    } as any);

    const fromAcc = await this.accountService.ensureAccount(
      1,
      1,
      input.fromMerchantId,
      currency
    );
    const toAcc = await this.accountService.ensureAccount(
      1,
      1,
      input.toMerchantId,
      currency
    );
    await this.ledgerService.post({
      bizType: 'transfer',
      bizNo: order.orderNo,
      requestNo: input.requestNo,
      currency,
      remark: '商户转账',
      entries: [
        { accountId: fromAcc.id, direction: 1, amount: amount.toString() },
        { accountId: toAcc.id, direction: 2, amount: amount.toString() },
      ],
    });
    return this.orderRepo.findOne({ where: { id: order.id } });
  }
}
