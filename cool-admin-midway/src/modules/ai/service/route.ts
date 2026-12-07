import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { In, Repository } from 'typeorm';
import { AiRouteEntity } from '../entity/route';
import { AiRouterService } from './router';

/**
 * AI 路由策略服务
 *
 * 标准 CRUD 继承 BaseService；额外提供：
 * - preview：按当前策略预演某模型会选中哪个渠道（不真正调用上游）
 * - ensureRoutes：按模型名幂等补建 ai_route（拉取模型 / 渠道保存后自动生成）
 * - sort：按传入 id 顺序写回 orderNum（拖拽 / 上移下移共用）
 * - page/list：默认按 orderNum ASC, id ASC 返回
 */
@Provide()
export class AiRouteService extends BaseService {
  @InjectEntityModel(AiRouteEntity)
  routeEntity: Repository<AiRouteEntity>;

  @Inject()
  router: AiRouterService;

  /**
   * 分页：默认按 orderNum 升序
   */
  async page(query: any, option?: any, connectionName?: string): Promise<any> {
    return super.page(this.withDefaultOrder(query), option, connectionName);
  }

  /**
   * 列表：默认按 orderNum 升序
   */
  async list(query: any, option?: any, connectionName?: string): Promise<any> {
    return super.list(this.withDefaultOrder(query), option, connectionName);
  }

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

  /**
   * 按模型名幂等补建路由：不存在则插入（orderNum 递增），存在则跳过
   * @param modelNames 对外模型名数组
   * @returns 新建条数
   */
  async ensureRoutes(modelNames: string[]): Promise<number> {
    const names = Array.from(
      new Set(
        (modelNames || [])
          .map(n => (n === undefined || n === null ? '' : String(n).trim()))
          .filter(n => !!n)
      )
    );
    if (!names.length) {
      return 0;
    }
    const exist = await this.routeEntity.find({
      where: { modelName: In(names) },
    });
    const existSet = new Set((exist || []).map(r => r.modelName));
    const toCreate = names.filter(n => !existSet.has(n));
    if (!toCreate.length) {
      return 0;
    }
    // 在当前最大 orderNum 基础上递增，保证自动生成的排到末尾
    const maxRows = await this.routeEntity.find({
      order: { orderNum: 'DESC' },
      take: 1,
    });
    let start =
      maxRows.length && Number.isFinite(Number(maxRows[0].orderNum))
        ? Number(maxRows[0].orderNum)
        : 0;
    const rows = toCreate.map(name => {
      start += 1;
      return this.routeEntity.create({
        modelName: name,
        strategy: 'priority',
        status: 1,
        orderNum: start,
      });
    });
    await this.routeEntity.save(rows);
    return rows.length;
  }

  /**
   * 按 id 顺序写回 orderNum（下标 + 1）
   * @param ids 路由 id 数组（已按目标顺序排列）
   */
  async sort(ids: number[]): Promise<void> {
    const list = (ids || [])
      .map(id => Number(id))
      .filter(id => Number.isFinite(id) && id > 0);
    if (!list.length) {
      return;
    }
    // 去重，保留首次出现的位置
    const seen = new Set<number>();
    const ordered = list.filter(id => {
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    });
    if (!ordered.length) {
      throw new CoolCommException('排序参数不合法');
    }
    for (let i = 0; i < ordered.length; i++) {
      await this.routeEntity.update(ordered[i], { orderNum: i + 1 });
    }
  }

  /** 未显式传排序时，默认 orderNum ASC */
  private withDefaultOrder(query: any): any {
    const q = { ...(query || {}) };
    if (!q.order) {
      q.order = 'orderNum';
    }
    if (!q.sort) {
      q.sort = 'asc';
    }
    return q;
  }
}
