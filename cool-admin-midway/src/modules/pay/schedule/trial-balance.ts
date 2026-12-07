import { Job, IJob } from '@midwayjs/cron';
import { Inject, ILogger } from '@midwayjs/core';
import { PayReconService } from '../service/recon';

/**
 * 每日试算平衡：Σ借 = Σ贷 兜底校验（不平即告警）
 */
@Job({
  cronTime: '0 30 0 * * *',
  start: true,
})
export class PayTrialBalanceJob implements IJob {
  @Inject()
  reconService: PayReconService;

  @Inject()
  logger: ILogger;

  async onTick() {
    const r = await this.reconService.dailyTrialBalance();
    if (r.balanced) {
      this.logger.info(
        `试算平衡通过 debit=${r.totalDebit} credit=${r.totalCredit}`
      );
    } else {
      this.logger.error(
        `试算不平衡 debit=${r.totalDebit} credit=${r.totalCredit}`
      );
    }
  }
}
