import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import * as moment from 'moment';
import { AiChannelEntity } from '../entity/channel';
import { AiProviderEntity } from '../entity/provider';
import { AiUpstreamService } from './upstream';

/**
 * AI 渠道管理服务
 *
 * 标准 CRUD 继承 BaseService；额外提供：
 * - testConnect：解密厂商 Key 后向真实上游发一次连通性探活，回写 lastCheckTime/lastCheckResult/status/failCount
 * - setStatus：手工启用/停用（业务非法状态在此拦截）
 * - page：关联厂商名、剔除 apiKeyCipher（列表永不出现密文）
 */
@Provide()
export class AiChannelService extends BaseService {
  @InjectEntityModel(AiChannelEntity)
  channelEntity: Repository<AiChannelEntity>;

  @Inject()
  upstream: AiUpstreamService;

  /**
   * 渠道连通性测试
   * @param id 渠道 id
   */
  async testConnect(
    id: number
  ): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const channelId = Number(id);
    if (!Number.isFinite(channelId) || channelId <= 0) {
      throw new CoolCommException('渠道 id 不合法');
    }
    const channel = await this.channelEntity.findOne({
      where: { id: channelId },
    });
    if (!channel) {
      throw new CoolCommException('渠道不存在');
    }
    const result = await this.upstream.testConnect(channel);
    const patch: any = {
      lastCheckTime: moment().format('YYYY-MM-DD HH:mm:ss'),
      lastCheckResult: result.ok
        ? `连接成功（${result.latencyMs}ms）`
        : String(result.error || '连接失败').slice(0, 255),
    };
    // 仅手工停用(0)不改状态；正常/异常随探活结果翻转，成功即清零失败计数
    if (Number(channel.status) !== 0) {
      patch.status = result.ok ? 1 : 2;
      if (result.ok) {
        patch.failCount = 0;
      }
    }
    await this.channelEntity.update(channelId, patch);
    return result;
  }

  /**
   * 启用/停用渠道
   * @param id 渠道 id
   * @param status 1 启用 / 0 停用
   */
  async setStatus(id: number, status: number): Promise<void> {
    const channelId = Number(id);
    const st = Number(status);
    if (!Number.isFinite(channelId) || channelId <= 0) {
      throw new CoolCommException('渠道 id 不合法');
    }
    if (st !== 0 && st !== 1) {
      throw new CoolCommException('状态仅支持 0(停用)/1(启用)');
    }
    const channel = await this.channelEntity.findOne({
      where: { id: channelId },
    });
    if (!channel) {
      throw new CoolCommException('渠道不存在');
    }
    const patch: any = { status: st };
    if (st === 1) {
      patch.failCount = 0;
    }
    await this.channelEntity.update(channelId, patch);
  }

  /**
   * 分页：关联厂商名，剔除敏感字段
   */
  async page(query: any): Promise<any> {
    const q = query || {};
    const qb = this.channelEntity
      .createQueryBuilder('a')
      .leftJoin(AiProviderEntity, 'p', 'p.id = a.providerId')
      .select('a.*')
      .addSelect('p.name', 'providerName');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.baseUrl LIKE :kw)', {
        kw: `%${q.keyWord}%`,
      });
    }
    if (
      q.providerId !== undefined &&
      q.providerId !== null &&
      q.providerId !== ''
    ) {
      qb.andWhere('a.providerId = :providerId', {
        providerId: Number(q.providerId),
      });
    }
    if (q.status !== undefined && q.status !== null && q.status !== '') {
      qb.andWhere('a.status = :status', { status: Number(q.status) });
    }
    if (q.protocol) {
      qb.andWhere('a.protocol = :protocol', { protocol: q.protocol });
    }
    const pageQuery = { ...q };
    if (!pageQuery.order || String(pageQuery.order).indexOf('.') === -1) {
      pageQuery.order = `a.${pageQuery.order || 'id'}`;
    }
    const res = await this.entityRenderPage(qb, pageQuery);
    (res.list || []).forEach((row: any) => {
      delete row.apiKeyCipher;
    });
    return res;
  }

  /**
   * 下拉列表：同样剔除厂商 Key 密文，避免 list 接口泄露
   */
  async list(query: any): Promise<any> {
    const q = query || {};
    const qb = this.channelEntity
      .createQueryBuilder('a')
      .leftJoin(AiProviderEntity, 'p', 'p.id = a.providerId')
      .select('a.*')
      .addSelect('p.name', 'providerName');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.baseUrl LIKE :kw)', {
        kw: `%${q.keyWord}%`,
      });
    }
    if (
      q.providerId !== undefined &&
      q.providerId !== null &&
      q.providerId !== ''
    ) {
      qb.andWhere('a.providerId = :providerId', {
        providerId: Number(q.providerId),
      });
    }
    if (q.status !== undefined && q.status !== null && q.status !== '') {
      qb.andWhere('a.status = :status', { status: Number(q.status) });
    }
    const rows = await qb.getRawMany();
    (rows || []).forEach((row: any) => {
      delete row.apiKeyCipher;
    });
    return rows;
  }
}
