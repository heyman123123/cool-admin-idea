import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayOrderEntity } from '../../entity/order';
import { PayLedgerService } from '../../service/ledger';
import { PayDepositService } from '../../service/deposit';

/**
 * 交易订单（只读列表 + 凭证链 + 主动查单同步）
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PayOrderEntity,
  pageQueryOp: {
    fieldEq: ['status', 'type', 'channelCode', 'merchantId', 'currency'],
    keyWordLikeFields: ['orderNo', 'requestNo', 'channelOrderNo'],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminPayOrderController extends BaseController {
  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  ledgerService: PayLedgerService;

  @Inject()
  depositService: PayDepositService;

  @Get('/credentialChain', { summary: '订单凭证链' })
  async credentialChain(@Query('orderNo') orderNo: string) {
    const order = await this.orderRepo.findOne({ where: { orderNo } });
    if (!order) throw new CoolCommException('订单不存在');
    const vouchers = await this.ledgerService.findByBiz('deposit', orderNo);
    const chain = [];
    for (const v of vouchers) {
      chain.push(await this.ledgerService.getVoucherChain(v.id));
    }
    return this.ok({ order, chain });
  }

  @Post('/sync', { summary: '主动查单同步' })
  async sync(@Body('orderNo') orderNo: string) {
    return this.ok(await this.depositService.querySync(orderNo));
  }
}
