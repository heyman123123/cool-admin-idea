import { Job, IJob } from '@midwayjs/cron';
import { Inject, ILogger } from '@midwayjs/core';
import { AiUsageService } from '../service/usage';

/**
 * 用量日汇总：每天 00:10 把昨天的 ai_usage_log 聚合进 ai_usage_daily
 * 幂等实现，失败可手动 POST /admin/ai/report/rollup 补跑
 */
@Job({
  cronTime: '0 10 0 * * *',
  start: true,
})
export class AiUsageRollupJob implements IJob {
  @Inject()
  usageService: AiUsageService;

  @Inject()
  logger: ILogger;

  async onTick() {
    try {
      const r = await this.usageService.rollupDaily();
      this.logger.info(`AI 用量日汇总完成 date=${r.date} rows=${r.rows}`);
    } catch (e: any) {
      this.logger.error(`AI 用量日汇总失败: ${e && e.message}`);
    }
  }
}
