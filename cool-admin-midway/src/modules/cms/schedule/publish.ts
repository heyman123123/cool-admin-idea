import {
  Provide,
  Inject,
  CommonSchedule,
  TaskLocal,
  FORMAT,
} from '@midwayjs/core';
import { ILogger } from '@midwayjs/logger';
import { CmsPublishService } from '../service/publish';

/**
 * CMS 定时发布/下线调度（每分钟扫描一次到点任务）
 */
@Provide()
export class CmsPublishSchedule implements CommonSchedule {
  @Inject()
  publishService: CmsPublishService;

  @Inject()
  logger: ILogger;

  @TaskLocal(FORMAT.CRONTAB.EVERY_MINUTE)
  async exec() {
    const start = Date.now();
    try {
      const res = await this.publishService.processDue();
      if (res.published || res.offlined) {
        this.logger.info(
          `CMS 定时任务：发布 ${res.published} 篇，下线 ${
            res.offlined
          } 篇，耗时 ${Date.now() - start}ms`
        );
      }
    } catch (e) {
      this.logger.error('CMS 定时发布任务异常', e);
    }
  }
}
