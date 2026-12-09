import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { In, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import * as moment from 'moment';
import { AiChannelEntity } from '../entity/channel';
import { AiModelEntity } from '../entity/model';
import { AiUpstreamService } from './upstream';
import { AiCryptoService } from './crypto';
import { AiRouteService } from './route';
import { AiUsageService } from './usage';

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

  @Inject()
  usageService: AiUsageService;

  /**
   * 渠道连通性测试
   * @param id 渠道 id
   */
  async testConnect(id: number): Promise<{
    ok: boolean;
    latencyMs: number;
    error?: string;
    meter?: any;
  }> {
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
    const requestId = uuidv4();
    const started = Date.now();
    const result = await this.upstream.testConnect(channel);
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const meter = result.ok ? result.meter : null;
    let checkText = result.ok
      ? `连接成功（${result.latencyMs}ms）`
      : String(result.error || '连接失败');
    if (result.ok && meter?.summary) {
      checkText = `${checkText}；${meter.summary}`;
    }
    const patch: any = {
      lastCheckTime: now,
      lastCheckResult: String(checkText).slice(0, 255),
    };
    if (result.ok && meter) {
      Object.assign(patch, this.meterPatch(meter, now));
    }
    // 仅手工停用(0)不改状态；正常/异常随探活结果翻转，成功即清零失败计数
    if (Number(channel.status) !== 0) {
      patch.status = result.ok ? 1 : 2;
      if (result.ok) {
        patch.failCount = 0;
      }
    }
    await this.channelEntity.update(channelId, patch);
    // 探活也记用量，标记 isTest=1；/models 本身无 token，厂商周期用量放 meter，不写入本条
    const promptTokens = 0;
    const completionTokens = 0;
    try {
      await this.usageService.record({
        requestId,
        channelId: channel.id,
        modelName: '__channel_test__',
        promptTokens,
        completionTokens,
        totalTokens: 0,
        duration: result.latencyMs || Date.now() - started,
        isStream: 0,
        httpStatus: result.ok ? 200 : 502,
        status: result.ok ? 1 : 0,
        errorCode: result.ok ? null : 'AI_CHANNEL_TEST_FAIL',
        errorMsg: result.ok
          ? null
          : String(result.error || '连接失败').slice(0, 500),
        isTest: 1,
        extraUsage: {
          scene: 'channel_test',
          path: '/models',
          vendorMeter: meter
            ? {
                source: meter.source,
                summary: meter.summary,
                usage: meter.usage,
              }
            : null,
        },
      });
    } catch {
      // 记账失败不影响探活结果
    }
    return result;
  }

  /**
   * 同步上游剩余额度（厂商支持时，如 Magpie quotas）
   */
  async syncQuota(id: number): Promise<{
    ok: boolean;
    summary?: string;
    meter?: any;
    error?: string;
  }> {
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
    try {
      const meter = await this.upstream.fetchVendorMeter(channel);
      if (!meter) {
        return {
          ok: false,
          error: '该上游未提供剩余额度接口（已探测 Magpie /magpie/quotas）',
        };
      }
      const now = moment().format('YYYY-MM-DD HH:mm:ss');
      await this.channelEntity.update(
        channelId,
        this.meterPatch(meter, now)
      );
      return { ok: true, summary: meter.summary, meter };
    } catch (e: any) {
      return {
        ok: false,
        error: String(e?.message || e || '同步失败').slice(0, 200),
      };
    }
  }

  /** 额度快照落库字段（列表直接读 usedTokens / remainSummary） */
  private meterPatch(meter: any, now: string): Record<string, any> {
    const used = Number(meter?.usedTokens) || 0;
    const remain = String(meter?.remainSummary || '').slice(0, 200);
    const summary =
      String(meter?.summary || '').slice(0, 255) ||
      (used || remain
        ? `已用 ${used.toLocaleString('en-US')} Tokens${remain ? ' · ' + remain : ''}`
        : '');
    return {
      quotaSummary: summary,
      quotaSnapshot: JSON.stringify({
        source: meter?.source,
        usage: meter?.usage,
        models: meter?.models || [],
        quotas: meter?.quotas || [],
        usedTokens: used,
        remainSummary: remain,
        syncedAt: now,
      }),
      quotaSyncTime: now,
    };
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
      // Magpie：必须带 kind=all，否则只有对话模型
      upstreamRes = await this.upstream.listModels(channel, { kind: 'all' });
    } catch (e: any) {
      const msg = e && e.message ? String(e.message) : '拉取上游模型失败';
      throw new CoolCommException(`拉取模型失败：${msg.slice(0, 200)}`);
    }

    const pulled = this.extractModels(upstreamRes);
    if (!pulled.length) {
      return { list: [] };
    }
    const names = pulled.map(p => p.name);

    // 幂等 upsert ai_model（按 name 唯一）
    // - 新建：用上游识别的 capability（Magpie kind / 名称启发式）
    // - 已存在：若库内仍是默认 chat、上游明确不是 chat，则纠正（避免 Magpie 图片被误标）
    const existRows = await this.modelEntity.find({
      where: { name: In(names) },
    });
    const capabilityMap = new Map<string, string>();
    (existRows || []).forEach(row => {
      capabilityMap.set(row.name, row.capability || 'chat');
    });
    const toCreate: AiModelEntity[] = [];
    const toFix: AiModelEntity[] = [];
    for (const item of pulled) {
      const existing = capabilityMap.get(item.name);
      if (!existing) {
        capabilityMap.set(item.name, item.capability);
        toCreate.push(
          this.modelEntity.create({
            name: item.name,
            capability: item.capability,
            isPublic: 0,
            status: 1,
          })
        );
        continue;
      }
      if (existing === 'chat' && item.capability !== 'chat') {
        capabilityMap.set(item.name, item.capability);
        const row = (existRows || []).find(r => r.name === item.name);
        if (row) {
          row.capability = item.capability;
          toFix.push(row);
        }
      }
    }
    if (toCreate.length) {
      await this.modelEntity.save(toCreate);
    }
    if (toFix.length) {
      await this.modelEntity.save(toFix);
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

  /**
   * 从上游 /models 响应提取模型名 + 能力
   * 兼容 {data:[...]} / 裸数组；识别 Magpie 的 kind，并跳过本系统不支持的 video/rerank
   */
  private extractModels(
    res: any
  ): Array<{ name: string; capability: string }> {
    const arr = Array.isArray(res)
      ? res
      : res && Array.isArray(res.data)
      ? res.data
      : [];
    const out: Array<{ name: string; capability: string }> = [];
    const seen = new Set<string>();
    for (const item of arr) {
      if (item === null || item === undefined) {
        continue;
      }
      const name =
        typeof item === 'string'
          ? item.trim()
          : String(item.id || item.name || '').trim();
      if (!name || seen.has(name)) {
        continue;
      }
      const capability = this.detectCapability(item, name);
      if (!capability) {
        continue;
      }
      seen.add(name);
      out.push({ name, capability });
    }
    return out;
  }

  /**
   * 推断能力类型：优先 Magpie kind → modalities → 名称启发式
   * 返回空串表示跳过（video / rerank 等本系统未支持）
   */
  private detectCapability(item: any, name: string): string {
    const kind =
      item && typeof item === 'object'
        ? String(item.kind || '').toLowerCase().trim()
        : '';
    if (kind === 'video' || kind === 'rerank') {
      return '';
    }
    if (kind === 'image') {
      return 'image';
    }
    if (kind === 'embedding') {
      return 'embedding';
    }
    if (kind === 'asr' || kind === 'audio' || kind === 'transcription') {
      return 'asr';
    }
    if (kind === 'tts' || kind === 'speech') {
      return 'tts';
    }
    if (kind === 'vision') {
      return 'vision';
    }
    if (kind === 'chat' || kind === 'llm') {
      return 'chat';
    }

    // Magpie / OpenAI：modalities.input 含 image 且非生图 → 多半是视觉 chat
    if (item && typeof item === 'object' && item.modalities) {
      const input = item.modalities.input || item.modalities;
      const output = item.modalities.output;
      if (Array.isArray(output) && output.includes('image')) {
        return 'image';
      }
      if (Array.isArray(input) && input.includes('image')) {
        return 'vision';
      }
    }

    return this.guessCapabilityFromName(name);
  }

  /** 名称启发式（Magpie 文档：id 含 image/flux/seedream/dall-e 等可识别为生图） */
  private guessCapabilityFromName(name: string): string {
    const n = String(name || '').toLowerCase();
    if (
      /(^|\/|_|-)(dall-e|gpt-image|flux|seedream|imagen|cogview|stable-diffusion|sdxl|kolors|hidream|wanx|midjourney)/.test(
        n
      ) ||
      /image[-_]?(gen|generation)?/.test(n)
    ) {
      return 'image';
    }
    if (/embed/.test(n)) {
      return 'embedding';
    }
    if (/(^|\/|_|-)(tts|speech)/.test(n)) {
      return 'tts';
    }
    if (/(whisper|asr|transcri)/.test(n)) {
      return 'asr';
    }
    return 'chat';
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
