import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { In, Repository } from 'typeorm';
import * as moment from 'moment';
import { AiChannelEntity } from '../entity/channel';
import { AiModelEntity } from '../entity/model';
import { AiUpstreamService } from './upstream';
import { AiCryptoService } from './crypto';
import { AiRouteService } from './route';

/** 拉取模型结果项 */
interface PulledModel {
  /** 上游模型 id（也是对外模型名） */
  id: string;
  /** 对外模型名 */
  name: string;
  /** 能力类型，默认 chat，前端可逐行改 */
  capability: string;
}

/**
 * AI 渠道管理服务
 *
 * 标准 CRUD 继承 BaseService；额外提供：
 * - testConnect：解密厂商 Key 后向真实上游发一次连通性探活，回写 lastCheckTime/lastCheckResult/status/failCount
 * - setStatus：手工启用/停用（业务非法状态在此拦截）
 * - pullModels：拉取上游模型，幂等 upsert ai_model 并 ensureRoutes 补建 ai_route
 * - page/list：不再关联厂商，剔除 apiKeyCipher（列表永不出现密文）
 * - modifyBefore/modifyAfter：渠道保存时加密 API Key、纠正 models 存储、保存后自动生成路由
 */
@Provide()
export class AiChannelService extends BaseService {
  @InjectEntityModel(AiChannelEntity)
  channelEntity: Repository<AiChannelEntity>;

  @InjectEntityModel(AiModelEntity)
  modelEntity: Repository<AiModelEntity>;

  @Inject()
  upstream: AiUpstreamService;

  @Inject()
  crypto: AiCryptoService;

  @Inject()
  routeService: AiRouteService;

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
   * 拉取上游模型
   * - 传 channelId：编辑态，解库内密文、用已存 baseUrl
   * - 未传 channelId：新建态，用入参 baseUrl + apiKey（仅内存，不落库不写日志）
   */
  async pullModels(payload: {
    channelId?: number | string;
    baseUrl?: string;
    apiKey?: string;
  }): Promise<{ list: PulledModel[] }> {
    const p = payload || {};
    const channel = await this.buildPullChannel(p);

    let upstreamRes: any;
    try {
      upstreamRes = await this.upstream.listModels(channel);
    } catch (e: any) {
      const msg = e && e.message ? String(e.message) : '拉取上游模型失败';
      throw new CoolCommException(`拉取模型失败：${msg.slice(0, 200)}`);
    }

    const names = this.extractModelNames(upstreamRes);
    if (!names.length) {
      return { list: [] };
    }

    // 幂等 upsert ai_model（按 name 唯一）：已存在保留其 capability，仅补缺失
    const existRows = await this.modelEntity.find({
      where: { name: In(names) },
    });
    const capabilityMap = new Map<string, string>();
    (existRows || []).forEach(row => {
      capabilityMap.set(row.name, row.capability || 'chat');
    });
    const toCreate = names
      .filter(name => !capabilityMap.has(name))
      .map(name => {
        capabilityMap.set(name, 'chat');
        return this.modelEntity.create({
          name,
          capability: 'chat',
          isPublic: 0,
          status: 1,
        });
      });
    if (toCreate.length) {
      await this.modelEntity.save(toCreate);
    }

    // 幂等补建路由
    await this.routeService.ensureRoutes(names);

    return {
      list: names.map(name => ({
        id: name,
        name,
        capability: capabilityMap.get(name) || 'chat',
      })),
    };
  }

  /**
   * 保存前钩子：
   * - apiKey 明文 → apiKeyCipher / apiKeyPrefix（实体无 apiKey 列，必须删除）
   * - 新增必填 Key + providerId 占位（去厂商后列仍非空）
   * - models 数组 → JSON 字符串
   */
  async modifyBefore(
    data: any,
    type: 'delete' | 'update' | 'add'
  ): Promise<void> {
    if (type === 'delete' || !data) {
      return;
    }
    const hasKey =
      data.apiKey !== undefined &&
      data.apiKey !== null &&
      String(data.apiKey).trim() !== '';
    if (hasKey) {
      data.apiKeyCipher = this.crypto.encrypt(String(data.apiKey));
      data.apiKeyPrefix = this.crypto.maskPrefix(String(data.apiKey));
    }
    if (type === 'add' && !hasKey) {
      throw new CoolCommException('新增渠道必须填写 API Key');
    }
    // 实体无 apiKey 列，编辑时留空表示不修改
    delete data.apiKey;
    // providerId 列非空但去厂商后不再由表单填写，占位 0
    if (
      type === 'add' &&
      (data.providerId === undefined ||
        data.providerId === null ||
        data.providerId === '')
    ) {
      data.providerId = 0;
    }
    if (data.models !== undefined) {
      data.models = this.normalizeModels(data.models);
    }
  }

  /**
   * 保存后钩子：渠道保存成功后按支持模型自动补建路由（幂等）
   */
  async modifyAfter(
    data: any,
    type: 'delete' | 'update' | 'add'
  ): Promise<void> {
    if (type === 'delete' || !data) {
      return;
    }
    const names = this.parseModels(data.models);
    if (names.length) {
      await this.routeService.ensureRoutes(names);
    }
  }

  /**
   * 分页：剔除敏感字段（不再关联厂商）
   */
  async page(query: any): Promise<any> {
    const q = query || {};
    const qb = this.channelEntity.createQueryBuilder('a').select('a.*');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.baseUrl LIKE :kw)', {
        kw: `%${q.keyWord}%`,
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
   * 下拉列表：同样剔除厂商 Key 密文，避免 list 接口泄露（不再关联厂商）
   */
  async list(query: any): Promise<any> {
    const q = query || {};
    const qb = this.channelEntity.createQueryBuilder('a').select('a.*');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.baseUrl LIKE :kw)', {
        kw: `%${q.keyWord}%`,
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

  /** 构造拉取模型用的临时渠道对象（不落库） */
  private async buildPullChannel(p: {
    channelId?: number | string;
    baseUrl?: string;
    apiKey?: string;
  }): Promise<AiChannelEntity> {
    const rawId = p.channelId;
    const channelId =
      rawId === undefined || rawId === null || rawId === ''
        ? null
        : Number(rawId);
    if (channelId !== null) {
      if (!Number.isFinite(channelId) || channelId <= 0) {
        throw new CoolCommException('渠道 id 不合法');
      }
      const found = await this.channelEntity.findOne({
        where: { id: channelId },
      });
      if (!found) {
        throw new CoolCommException('渠道不存在');
      }
      return found;
    }
    const baseUrl = p.baseUrl ? String(p.baseUrl).trim() : '';
    const apiKey = p.apiKey ? String(p.apiKey).trim() : '';
    if (!baseUrl) {
      throw new CoolCommException('请先填写上游 BaseURL');
    }
    if (!apiKey) {
      throw new CoolCommException('请先填写 API Key');
    }
    // 仅内存加密成与实体一致的密文，交给 upstream 统一解密鉴权；不落库
    return this.channelEntity.create({
      baseUrl,
      apiKeyCipher: this.crypto.encrypt(apiKey),
    });
  }

  /** 从上游 /models 响应中提取模型名数组（兼容 {data:[...]} 与裸数组） */
  private extractModelNames(res: any): string[] {
    const arr = Array.isArray(res)
      ? res
      : res && Array.isArray(res.data)
      ? res.data
      : [];
    const names = arr
      .map((item: any) => {
        if (item === null || item === undefined) {
          return '';
        }
        if (typeof item === 'string') {
          return item.trim();
        }
        return String(item.id || item.name || '').trim();
      })
      .filter((name: string) => !!name);
    return Array.from(new Set(names));
  }

  /** models 归一：数组/逗号串 → JSON 字符串；空 → null */
  private normalizeModels(value: any): any {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    if (Array.isArray(value)) {
      const arr = Array.from(
        new Set(value.map(v => String(v).trim()).filter((v: string) => !!v))
      );
      return arr.length ? JSON.stringify(arr) : null;
    }
    if (typeof value === 'string') {
      const s = value.trim();
      if (!s) {
        return null;
      }
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) {
          const arr = Array.from(
            new Set(parsed.map(v => String(v).trim()).filter(v => !!v))
          );
          return arr.length ? JSON.stringify(arr) : null;
        }
      } catch {
        // 非 JSON，按逗号分隔兜底
      }
      const arr = Array.from(
        new Set(
          s
            .split(',')
            .map(v => v.trim())
            .filter(v => !!v)
        )
      );
      return arr.length ? JSON.stringify(arr) : null;
    }
    return value;
  }

  /** 把 models（JSON 字符串 / 数组 / 逗号串）解析成模型名数组 */
  private parseModels(value: any): string[] {
    if (!value) {
      return [];
    }
    if (Array.isArray(value)) {
      return value.map(v => String(v).trim()).filter(v => !!v);
    }
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          return parsed.map(v => String(v).trim()).filter(v => !!v);
        }
      } catch {
        // 忽略，按逗号兜底
      }
      return value
        .split(',')
        .map(v => v.trim())
        .filter(v => !!v);
    }
    return [];
  }
}
