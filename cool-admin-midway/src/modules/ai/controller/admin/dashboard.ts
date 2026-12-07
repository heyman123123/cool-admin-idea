import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiDashboardService } from '../../service/dashboard';

/**
 * AI 概览大盘
 */
@Provide()
@CoolController()
export class AdminAiDashboardController extends BaseController {
  @Inject()
  aiDashboardService: AiDashboardService;

  /**
   * 概览大盘：KPI + 趋势 + 渠道健康 + Top 榜 + 配额告警（GET / POST 均支持）
   */
  @Get('/overview', { summary: '概览大盘' })
  async overviewGet(@Query('range') range: string) {
    return this.ok(await this.aiDashboardService.overview(range));
  }

  @Post('/overview', { summary: '概览大盘' })
  async overview(@Body('range') range: string) {
    return this.ok(await this.aiDashboardService.overview(range));
  }
}
