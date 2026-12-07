import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolTag,
  TagTypes,
} from '@cool-midway/core';
import { Context } from '@midwayjs/koa';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayOrderEntity } from '../../entity/order';
import { PaySignMiddleware } from '../../middleware/sign';
import { PayRawBodyMiddleware } from '../../middleware/raw-body';
import { PayDepositService } from '../../service/deposit';
import { PayWithdrawService } from '../../service/withdraw';
import { PaySplitService } from '../../service/split';
import { PayAccountService } from '../../service/account';
import { PayTradeService } from '../../service/trade';

/**
 * 开放 API（API Key + HMAC 签名 + nonce 防重放）
 * 金额单位：最小单位字符串（如 USD 分）
 */
@Provide()
@CoolController(
  { api: [] },
  { middleware: [PayRawBodyMiddleware, PaySignMiddleware] }
)
export class AppPayOpenController extends BaseController {
  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  depositService: PayDepositService;

  @Inject()
  withdrawService: PayWithdrawService;

  @Inject()
  splitService: PaySplitService;

  @Inject()
  accountService: PayAccountService;

  @Inject()
  tradeService: PayTradeService;

  @Inject()
  ctx: Context;

  private merchantId(): string {
    return String((this.ctx as any).payMerchantId || '');
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/deposit', { summary: '创建充值订单' })
  async deposit(
    @Body()
    body: {
      amount: string;
      currency: string;
      requestNo: string;
      subject?: string;
      returnUrl?: string;
      notifyUrl: string;
    }
  ) {
    const order = await this.depositService.createDeposit({
      merchantId: this.merchantId(),
      amount: body.amount,
      currency: body.currency,
      requestNo: body.requestNo,
      subject: body.subject,
      returnUrl: body.returnUrl,
      notifyUrl: body.notifyUrl,
    });
    return this.ok({
      orderNo: order.orderNo,
      payUrl: order.payUrl,
      status: order.status,
    });
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Get('/order', { summary: '查询订单' })
  async order(@Query('orderNo') orderNo: string) {
    const order = await this.orderRepo.findOne({ where: { orderNo } });
    return this.ok(order);
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/withdraw', { summary: '申请提现' })
  async withdraw(
    @Body()
    body: {
      amount: string;
      fee?: string;
      currency: string;
      requestNo: string;
      kycLevel?: number;
      remark?: string;
    }
  ) {
    const w = await this.withdrawService.apply({
      merchantId: this.merchantId(),
      amount: body.amount,
      fee: body.fee,
      currency: body.currency,
      requestNo: body.requestNo,
      kycLevel: body.kycLevel,
      remark: body.remark,
    });
    return this.ok({
      withdrawId: w?.id,
      reviewStatus: w?.reviewStatus,
      status: w?.status,
    });
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/split', { summary: '执行订单分账' })
  async split(
    @Body() body: { orderId: number; ruleId?: number; items?: any[] }
  ) {
    const records = await this.splitService.executeSplit(body);
    return this.ok(
      records.map(r => ({ receiverId: r.receiverId, amount: r.amount }))
    );
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Get('/balance', { summary: '查询商户余额' })
  async balance(@Query('currency') currency: string) {
    const accounts = await this.accountService.findAccounts(
      1,
      this.merchantId(),
      currency
    );
    return this.ok(
      accounts.map(a => ({
        currency: a.currency,
        available: a.available,
        frozen: a.frozen,
        balance: a.balance,
      }))
    );
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/refund', { summary: '发起退款' })
  async refund(
    @Body()
    body: {
      orderNo: string;
      amount?: string;
      requestNo: string;
      reason?: string;
    }
  ) {
    const order = await this.tradeService.refund({
      merchantId: this.merchantId(),
      orderNo: body.orderNo,
      amount: body.amount,
      requestNo: body.requestNo,
      reason: body.reason,
    });
    return this.ok({ orderNo: order.orderNo, status: order.status });
  }

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/transfer', { summary: '商户转账' })
  async transfer(
    @Body()
    body: {
      toMerchantId: string;
      amount: string;
      currency: string;
      requestNo: string;
      remark?: string;
    }
  ) {
    const order = await this.tradeService.transfer({
      fromMerchantId: this.merchantId(),
      toMerchantId: body.toMerchantId,
      amount: body.amount,
      currency: body.currency,
      requestNo: body.requestNo,
      remark: body.remark,
    });
    return this.ok({ orderNo: order.orderNo, status: order.status });
  }
}
