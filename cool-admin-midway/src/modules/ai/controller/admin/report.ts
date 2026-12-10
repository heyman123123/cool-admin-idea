import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiReportService } from '../../service/report';
import { AiUsageService } from '../../service/usage';

/**
 * AI 用量报表
 */
@Provide()
@CoolController()
export class AdminAiReportController extends BaseController {
  @Inject()
  aiReportService: AiReportService;

  @Inject()
  aiUsageService: AiUsageService;

  /**
   * 用量报表：趋势 + 分组明细 + 合计（GET / POST 均支持）
   */
  @Get('/usage', { summary: '用量报表' })
  async usageGet(@Query() query: any) {
    return this.ok(await this.aiReportService.usage(query));
  }

  @Post('/usage', { summary: '用量报表' })
  async usage(@Body() query: any) {
    return this.ok(await this.aiReportService.usage(query));
  }

  /**
   * 手动触发某天用量日汇总（幂等，可重跑）
   * body: { date?: 'YYYY-MM-DD' }，不传默认昨天
   */
  @Post('/rollup', { summary: '重算用量日汇总' })
  async rollup(@Body() body: any) {
    // 传 from/to 可批量回填历史区间（一天一次，逐日覆盖，幂等）
    if (body && body.from && body.to) {
      return this.ok(
        await this.aiUsageService.rollupRange(body.from, body.to)
      );
    }
    return this.ok(await this.aiUsageService.rollupDaily(body && body.date));
  }

  /**
   * 日汇总报表（读 ai_usage_daily，适合大时间区间）
   */
  @Get('/daily', { summary: '日汇总报表' })
  async dailyGet(@Query() query: any) {
    return this.ok(await this.aiReportService.daily(query));
  }

  @Post('/daily', { summary: '日汇总报表' })
  async daily(@Body() query: any) {
    return this.ok(await this.aiReportService.daily(query));
  }
}
