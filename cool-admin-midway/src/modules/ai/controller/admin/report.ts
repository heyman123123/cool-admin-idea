import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiReportService } from '../../service/report';

/**
 * AI 用量报表
 */
@Provide()
@CoolController()
export class AdminAiReportController extends BaseController {
  @Inject()
  aiReportService: AiReportService;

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
}
