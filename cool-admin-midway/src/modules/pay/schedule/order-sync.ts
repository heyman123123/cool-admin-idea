import { Job, IJob } from '@midwayjs/cron';
import { Inject, ILogger } from '@midwayjs/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { PayOrderEntity } from '../entity/order';
import { PayDepositService } from '../service/deposit';

/**
 * 订单查单补偿：处理中/待支付订单主动向渠道查单（以主动查单为准）
 */
@Job({
  cronTime: '0 */5 * * * *',
  start: true,
})
export class PayOrderSyncJob implements IJob {
  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @Inject()
  depositService: PayDepositService;

  @Inject()
  logger: ILogger;

  async onTick() {
    const before = new Date(Date.now() - 2 * 60 * 1000);
    const orders = await this.orderRepo.find({
      where: { status: In([1, 2]), createTime: LessThan(before) },
      take: 50,
      order: { id: 'ASC' },
    });
    if (!orders.length) return;
    this.logger.info(`支付查单补偿开始，共 ${orders.length} 笔`);
    for (const o of orders) {
      try {
        await this.depositService.querySync(o.orderNo);
      } catch (err: any) {
        this.logger.warn(`查单失败 ${o.orderNo}: ${err?.message || err}`);
      }
    }
  }
}
