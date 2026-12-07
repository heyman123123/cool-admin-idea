import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { AiReportService } from './report';

/**
 * AI 概览大盘服务
 *
 * 组装逻辑复用 AiReportService.overview（数据范围已在其内部按 ctx.admin 过滤），
 * 页面控制器只调用本服务，不直接拼装聚合。
 */
@Provide()
export class AiDashboardService extends BaseService {
  @Inject()
  reportService: AiReportService;

  /**
   * 概览大盘
   * @param range today / 7d / month
   */
  async overview(range: string): Promise<any> {
    const r = range === undefined || range === null ? 'today' : String(range);
    return await this.reportService.overview(r);
  }
}
