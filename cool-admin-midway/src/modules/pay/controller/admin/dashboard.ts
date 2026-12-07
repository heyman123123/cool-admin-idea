import { Controller, Get, Inject, Provide } from '@midwayjs/core';
import { BaseController } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayOrderEntity } from '../../entity/order';
import { PayWithdrawEntity } from '../../entity/withdraw';
import { PayReconDiffEntity } from '../../entity/recon_diff';
import { PayChannelEntity } from '../../entity/channel';
import { PayReconService } from '../../service/recon';

/**
 * 支付中台概览
 */
@Provide()
@Controller('/admin/pay/dashboard')
export class AdminPayDashboardController extends BaseController {
  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @InjectEntityModel(PayWithdrawEntity)
  withdrawRepo: Repository<PayWithdrawEntity>;

  @InjectEntityModel(PayReconDiffEntity)
  diffRepo: Repository<PayReconDiffEntity>;

  @InjectEntityModel(PayChannelEntity)
  channelRepo: Repository<PayChannelEntity>;

  @Inject()
  reconService: PayReconService;

  @Get('/overview', { summary: '概览统计' })
  async overview() {
    const today = new Date().toISOString().slice(0, 10);
    const start = `${today} 00:00:00`;

    const todayOrderRow = await this.orderRepo
      .createQueryBuilder('o')
      .select('COUNT(1)', 'cnt')
      .addSelect(
        'COALESCE(SUM(CASE WHEN o.status = 3 THEN o.amount ELSE 0 END),0)',
        'succ'
      )
      .where('o.createTime >= :start', { start })
      .getRawOne();

    const pendingWithdraw = await this.withdrawRepo.count({
      where: { reviewStatus: 1 },
    });
    const pendingDiff = await this.diffRepo.count({
      where: { handleStatus: 1 },
    });
    const enabledChannels = await this.channelRepo.count({
      where: { status: 1 },
    });
    const trial = await this.reconService.dailyTrialBalance();

    return this.ok({
      todayOrderCount: Number(todayOrderRow?.cnt || 0),
      todaySuccessAmount: String(todayOrderRow?.succ || '0'),
      pendingWithdraw,
      pendingDiff,
      enabledChannels,
      trialBalance: trial,
    });
  }
}
