import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiRouteEntity } from '../../entity/route';
import { AiRouteService } from '../../service/route';

/**
 * AI 路由策略管理
 */
@Provide()
@CoolController({
  api: ['delete', 'update', 'info', 'list', 'page'],
  entity: AiRouteEntity,
  service: AiRouteService,
})
export class AdminAiRouteController extends BaseController {
  @Inject()
  aiRouteService: AiRouteService;

  /**
   * 路由预览（GET，便于排障时直接打开）
   */
  @Get('/preview', { summary: '路由预览' })
  async previewGet(@Query('modelName') modelName: string) {
    return this.ok(await this.aiRouteService.preview(modelName));
  }

  /**
   * 路由预览（POST，供前端表单调用）
   */
  @Post('/preview', { summary: '路由预览' })
  async preview(@Body('modelName') modelName: string) {
    return this.ok(await this.aiRouteService.preview(modelName));
  }

  /**
   * 路由排序：按 ids 顺序写回 orderNum（拖拽 / 上移下移共用）
   */
  @Post('/sort', { summary: '路由排序' })
  async sort(@Body('ids') ids: number[]) {
    await this.aiRouteService.sort(ids);
    return this.ok();
  }
}
