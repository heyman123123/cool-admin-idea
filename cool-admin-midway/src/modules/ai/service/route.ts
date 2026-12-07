import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { AiRouteEntity } from '../entity/route';
import { AiRouterService } from './router';

/**
 * AI 路由策略服务
 *
 * 标准 CRUD 继承 BaseService；额外提供 preview：按当前策略预演某模型会选中哪个渠道，
 * 供后台「路由预览」排障（不真正调用上游）。
 */
@Provide()
export class AiRouteService extends BaseService {
  @InjectEntityModel(AiRouteEntity)
  routeEntity: Repository<AiRouteEntity>;

  @Inject()
  router: AiRouterService;

  /**
   * 路由预览
   * @param modelName 对外模型名
   */
  async preview(
    modelName: string
  ): Promise<{ channel: any; strategy: string }> {
    const name =
      modelName === undefined || modelName === null
        ? ''
        : String(modelName).trim();
    if (!name) {
      return { channel: null, strategy: '' };
    }
    return await this.router.preview(name);
  }
}
