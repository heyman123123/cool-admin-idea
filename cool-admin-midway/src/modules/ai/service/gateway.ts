import { Inject, Provide } from '@midwayjs/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AiModelEntity } from '../entity/model';
import { AiApiKeyEntity } from '../entity/apikey';
import { AiChannelEntity } from '../entity/channel';
import { AiKeyService } from './key';
import { AiRateLimitService } from './ratelimit';
import { AiRouterService } from './router';
import { AiUpstreamService, NormalizedUsage } from './upstream';
import { AiUsageService } from './usage';
import { AiGatewayError, toOpenAIError } from '../utils/openai-error';
import { estimateMessagesTokens, estimateTokens } from '../utils/tokens';

/** 内存兜底 usage（无上游 usage 且未估算时的零值） */
/** 请求体上限：2MB（含历史上下文） */
const MAX_BODY_BYTES = 2 * 1024 * 1024;
/** 单次请求消息条数上限 */
const MAX_MESSAGES = 200;
/** 单条消息字符数上限 */
const MAX_MESSAGE_CHARS = 200_000;

/** 内存兜底 usage（无上游 usage 且未估算时的零值） */
const EMPTY_USAGE: NormalizedUsage = {
  prompt_tokens: 0,
  completion_tokens: 0,
  total_tokens: 0,
  estimated: true,
};

/** 生成平台 Key 的请求头名（OpenAI 兼容） */
const AUTHORIZATION = 'Authorization';

/** 单个非流式调用返回（网关内部消费） */
interface NonStreamCallResult {
  data: any;
  usage?: NormalizedUsage;
  extraUsage?: any;
}

/** runNonStream 入参 */
interface NonStreamOptions {
  ak: AiApiKeyEntity;
  modelName: string;
  requestId: string;
  started: number;
  clientIp: string;
  /** 失败记账时使用的 prompt 估算 token（上游未回 usage 时） */
  promptTokens: number;
  /** 多模态额外口径（images / audioSeconds） */
  extraUsage?: any;
  /** 测试调用标记（请求头 X-AI-Test） */
  isTest?: boolean;
  call: (channel: AiChannelEntity) => Promise<NonStreamCallResult>;
}

/** 用量记账入参 */
interface UsageRecordOptions {
  ak?: AiApiKeyEntity | null;
  channelId?: number | null;
  modelName: string;
  requestId: string;
  started: number;
  isStream: boolean;
  ok: boolean;
  httpStatus?: number | null;
  usage?: NormalizedUsage | null;
  promptTokens?: number;
  firstTokenMs?: number | null;
  extraUsage?: any;
  errorCode?: string;
  errorMsg?: string;
  clientIp?: string;
  /** 测试调用（渠道探活 / X-AI-Test） */
  isTest?: boolean;
}

/**
 * 本机/内网地址判定：仅这类来源才允许信任 X-Forwarded-For。
 * 防止客户端伪造 XFF 绕过 IP 白名单。
 */
function isPrivateAddress(ip: string): boolean {
  const s = String(ip || '').replace(/^::ffff:/, '');
  if (!s) return false;
  if (s === '::1' || s === 'localhost') return true;
  if (/^127\./.test(s)) return true;
  if (/^10\./.test(s)) return true;
  if (/^192\.168\./.test(s)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(s)) return true;
  return false;
}

/**
 * AI 网关编排服务（T8 核心）
 *
 * 一条外部请求的流水线：鉴权(平台 Key) → 权限(模型/IP/配额) → 限流(RPM/RPD/并发)
 * → 选路(四策略+熔断) → 上游(含 SSE) → requestId 幂等计量 → 兜底(失败换渠道)。
 *
 * 约定：
 * - 对外 `/v1/*` 天然免 JWT（不在 `/admin/` 前缀下），由本服务自校验平台 Key；
 * - 全部上游调用只经 `AiUpstreamService`，本服务只做编排，不拼 axios；
 * - 兜底循环「全程只记一次用量」（requestId 唯一索引幂等）：
 *   失败换渠道的中间尝试不记账，只在最终成功/最终失败时记一条。
 * - 错误统一抛 `AiGatewayError`，由网关控制器用 `toOpenAIError` 落成 OpenAI 错误体。
 */
@Provide()
export class AiGatewayService {
  @Inject()
  keyService: AiKeyService;

  @Inject()
  rateLimitService: AiRateLimitService;

  @Inject()
  routerService: AiRouterService;

  @Inject()
  upstreamService: AiUpstreamService;

  @Inject()
  usageService: AiUsageService;

  @InjectEntityModel(AiModelEntity)
  modelEntity: Repository<AiModelEntity>;

  // ===========================================================================
  // 对外入口（控制器只做参数透传）
  // ===========================================================================

  /**
   * 处理 /v1/chat/completions：非流式返回上游 JSON，流式直接写 ctx（SSE）。
   * @returns 非流式成功时返回上游原始响应体；流式时返回 undefined（响应已直写）
   */
  async handleChat(ctx: any, body: any): Promise<any> {
    const started = Date.now();
    const modelName = this.modelNameOf(body, ctx);
    if (!modelName) {
      throw AiGatewayError.modelNotFound('缺少 model 参数');
    }
    let ak: AiApiKeyEntity | undefined;
    try {
      const prep = await this.prepare(ctx, body, modelName);
      ak = prep.ak;
      if (body && body.stream === true) {
        return await this.streamChat(
          ctx,
          body,
          ak,
          modelName,
          prep.requestId,
          started,
          prep.isTest
        );
      }
      return await this.nonStreamChat(
        ctx,
        body,
        ak,
        modelName,
        prep.requestId,
        started,
        prep.isTest
      );
    } finally {
      if (ak) {
        await this.rateLimitService.release(ak.id);
      }
    }
  }

  /**
   * 处理 /v1/embeddings：返回上游原始 JSON（含 usage）。
   */
  async handleEmbeddings(ctx: any, body: any): Promise<any> {
    const started = Date.now();
    const modelName = this.modelNameOf(body, ctx);
    if (!modelName) {
      throw AiGatewayError.modelNotFound('缺少 model 参数');
    }
    let ak: AiApiKeyEntity | undefined;
    try {
      const prep = await this.prepare(ctx, body, modelName);
      ak = prep.ak;
      return await this.runNonStream({
        ak,
        modelName,
        requestId: prep.requestId,
        started,
        clientIp: this.clientIp(ctx),
        promptTokens: this.estimatePromptTokens(body),
        isTest: prep.isTest,
        call: async channel => {
          const res = await this.upstreamService.embedding(
            channel,
            this.buildUpstreamBody(body, channel, prep.requestId)
          );
          return { data: res.data, usage: res.usage };
        },
      });
    } finally {
      if (ak) {
        await this.rateLimitService.release(ak.id);
      }
    }
  }

  /**
   * 处理 GET /v1/models：返回该 Key 可用且对成员开放的模型（OpenAI list 格式）。
   */
  async handleModels(ctx: any): Promise<any> {
    const requestId = uuidv4();
    if (ctx && typeof ctx.set === 'function') {
      ctx.set('X-Request-Id', requestId);
    }
    const ak = await this.authenticate(ctx);
    // 列表接口只做 IP/配额级权限（模型名传空，跳过模型白名单）
    await this.keyService.checkPermission(ak, '', this.clientIp(ctx));
    // 列表接口同样计入 RPM/RPD，避免被无限刷
    await this.rateLimitService.check(ak, 0);

    const rows = await this.modelEntity.find({
      where: { status: 1, isPublic: 1 },
      order: { id: 'ASC' },
    });
    const allowed = this.parseAllowedModels(ak.allowedModels);
    const data = rows
      .filter(m => !allowed || allowed.includes(m.name))
      .map(m => ({
        id: m.name,
        object: 'model',
        created: 0,
        owned_by: 'ai-platform',
        capability: m.capability,
      }));
    return { object: 'list', data };
  }

  /**
   * 处理 POST /v1/images/generations：文生图（P1）。
   */
  async handleImage(ctx: any, body: any): Promise<any> {
    const started = Date.now();
    const modelName = this.modelNameOf(body, ctx);
    if (!modelName) {
      throw AiGatewayError.modelNotFound('缺少 model 参数');
    }
    const images = Number(body && body.n) > 0 ? Number(body.n) : 1;
    let ak: AiApiKeyEntity | undefined;
    try {
      const prep = await this.prepare(ctx, body, modelName);
      ak = prep.ak;
      return await this.runNonStream({
        ak,
        modelName,
        requestId: prep.requestId,
        started,
        clientIp: this.clientIp(ctx),
        promptTokens: this.estimatePromptTokens(body),
        extraUsage: { images },
        isTest: prep.isTest,
        call: async channel => ({
          data: await this.upstreamService.image(
            channel,
            this.buildUpstreamBody(body, channel, prep.requestId)
          ),
        }),
      });
    } finally {
      if (ak) {
        await this.rateLimitService.release(ak.id);
      }
    }
  }

  /**
   * 处理 /v1/audio/transcriptions（multipart，P1）与 /v1/audio/speech（TTS，P2）。
   * - transcriptions：取 ctx.files 首个文件透传上游转写；
   * - speech：P2 规划，暂未实现，返回明确的 502 错误体。
   */
  async handleAudio(ctx: any, body: any): Promise<any> {
    const path = String((ctx && (ctx.path || ctx.url)) || '');
    if (path.indexOf('/audio/speech') >= 0) {
      throw AiGatewayError.upstream('语音合成（TTS）为 P2 规划，暂未开放');
    }

    const fields = (ctx && ctx.fields) || {};
    const modelName = this.modelNameOf(body, ctx);
    if (!modelName) {
      throw AiGatewayError.modelNotFound('缺少 model 参数');
    }
    const file = ctx && ctx.files && ctx.files.length > 0 ? ctx.files[0] : null;
    if (!file) {
      throw AiGatewayError.upstream('缺少音频文件');
    }

    const started = Date.now();
    let ak: AiApiKeyEntity | undefined;
    try {
      const prep = await this.prepare(ctx, body, modelName);
      ak = prep.ak;
      return await this.runNonStream({
        ak,
        modelName,
        requestId: prep.requestId,
        started,
        clientIp: this.clientIp(ctx),
        promptTokens: 0,
        isTest: prep.isTest,
        call: async channel => {
          const transcribeFile = {
            data: file.data,
            path: typeof file.data === 'string' ? file.data : undefined,
            stream:
              file.data && typeof file.data.pipe === 'function'
                ? file.data
                : undefined,
            filename: file.filename,
            mimetype: file.mimetype,
            model: this.resolveUpstreamModel(channel, modelName),
            requestId: prep.requestId,
            fields: this.pickFormFields(fields),
          };
          const data = await this.upstreamService.transcribe(
            channel,
            transcribeFile
          );
          return { data };
        },
      });
    } finally {
      if (ak) {
        await this.rateLimitService.release(ak.id);
      }
    }
  }

  // ===========================================================================
  // 流水线装配
  // ===========================================================================

  /**
   * 公共前段：鉴权 → 模型校验 → 权限 → 限流校验 → 占用并发槽。
   * @returns ak / requestId / isTest；调用方必须在 finally 中 release(ak.id)
   */
  private async prepare(
    ctx: any,
    body: any,
    modelName: string
  ): Promise<{ ak: AiApiKeyEntity; requestId: string; isTest: boolean }> {
    const requestId = uuidv4();
    if (ctx && typeof ctx.set === 'function') {
      ctx.set('X-Request-Id', requestId);
    }
    this.assertRequestWithinLimits(ctx, body);
    const ak = await this.authenticate(ctx);
    if (modelName) {
      await this.resolveModel(modelName);
      await this.keyService.checkPermission(ak, modelName, this.clientIp(ctx));
      const estimate = this.estimatePromptTokens(body);
      await this.rateLimitService.check(ak, estimate);
      // 原子预占配额，避免并发请求同时通过检查后超卖
      // 预占 = prompt 估算 + 输出预算，避免按极小的 prompt 值预占导致配额形同虚设
      const reserved = await this.keyService.reserveTokens(
        ak,
        estimate + this.outputBudgetOf(body)
      );
      (ak as any).__reserved = reserved;
    } else {
      await this.keyService.checkPermission(ak, '', this.clientIp(ctx));
    }
    await this.rateLimitService.acquire(ak.id);
    return { ak, requestId, isTest: this.isTestRequest(ctx) };
  }

  /**
   * 请求体基本防护：消息条数、单条内容长度、整体体积上限。
   * 目的是挡住超大 body 打爆内存，以及用超长上下文刷成本的请求。
   */
  private assertRequestWithinLimits(ctx: any, body: any): void {
    const rawLength = Number(
      (ctx && ctx.request && ctx.request.header &&
        ctx.request.header['content-length']) ||
        (ctx && ctx.headers && ctx.headers['content-length']) ||
        0
    );
    if (rawLength > MAX_BODY_BYTES) {
      throw new AiGatewayError(
        'AI_INVALID_REQUEST',
        `请求体过大（上限 ${Math.floor(MAX_BODY_BYTES / 1024 / 1024)}MB）`,
        413
      );
    }
    if (body && Array.isArray(body.messages)) {
      if (body.messages.length > MAX_MESSAGES) {
        throw new AiGatewayError(
          'AI_INVALID_REQUEST',
          `消息条数过多（上限 ${MAX_MESSAGES} 条）`,
          400
        );
      }
      for (const msg of body.messages) {
        const content = msg && msg.content;
        if (typeof content === 'string' && content.length > MAX_MESSAGE_CHARS) {
          throw new AiGatewayError(
            'AI_INVALID_REQUEST',
            `单条消息过长（上限 ${MAX_MESSAGE_CHARS} 字符）`,
            400
          );
        }
      }
    }
  }

  /** 非流式 chat 主路径（含兜底换渠道） */
  private async nonStreamChat(
    ctx: any,
    body: any,
    ak: AiApiKeyEntity,
    modelName: string,
    requestId: string,
    started: number,
    isTest = false
  ): Promise<any> {
    const clientIp = this.clientIp(ctx);
    return await this.runNonStream({
      ak,
      modelName,
      requestId,
      started,
      clientIp,
      promptTokens: this.estimatePromptTokens(body),
      isTest,
      call: async channel => {
        const res = await this.upstreamService.chat(
          channel,
          this.buildUpstreamBody(body, channel, requestId)
        );
        return { data: res.data, usage: res.usage };
      },
    });
  }

  /**
   * 非流式通用执行器：选路 → 调上游 → 成功记账返回；失败换渠道；全程只记一次用量。
   */
  private async runNonStream(opts: NonStreamOptions): Promise<any> {
    const {
      ak,
      modelName,
      requestId,
      started,
      clientIp,
      promptTokens,
      extraUsage,
      isTest,
      call,
    } = opts;
    const route = await this.routerService.getRoute(modelName);
    const maxRetry = this.maxRetryOf(route);
    const failover = this.failoverOf(route);

    const exclude: number[] = [];
    let attempt = 0;
    let lastErr: any = null;
    let lastChannelId: number | null = null;

    for (;;) {
      const channels = await this.routerService.pick(modelName, exclude);
      const channel = channels[0];
      if (!channel) {
        lastErr =
          lastErr || AiGatewayError.upstream(`模型 ${modelName} 暂无可用渠道`);
        break;
      }
      lastChannelId = Number(channel.id);
      const attemptStart = Date.now();
      try {
        const res = await call(channel);
        await this.safeReportSuccess(channel.id, Date.now() - attemptStart);
        await this.safeRecord({
          ak,
          channelId: channel.id,
          modelName,
          requestId,
          started,
          isStream: false,
          ok: true,
          httpStatus: 200,
          usage: res.usage || EMPTY_USAGE,
          extraUsage: res.extraUsage ?? extraUsage,
          clientIp,
          isTest,
        });
        await this.safeSettle(ak, res.usage);
        return res.data;
      } catch (e: any) {
        lastErr = e;
        // 4xx（参数错、鉴权错等）是调用方侧问题，换渠道只会放大成本，直接透传
        if (!this.isRetryable(e)) {
          break;
        }
        await this.safeReportFail(channel.id);
        exclude.push(Number(channel.id));
        attempt += 1;
        if (!failover || attempt > maxRetry) {
          break;
        }
      }
    }

    // 全部失败：只记一次失败用量
    const status = toOpenAIError(lastErr).status;
    await this.safeRecord({
      ak,
      channelId: lastChannelId,
      modelName,
      requestId,
      started,
      isStream: false,
      ok: false,
      httpStatus: status,
      usage: null,
      promptTokens,
      extraUsage,
      errorCode: (lastErr && lastErr.code) || 'AI_UPSTREAM_ERROR',
      errorMsg: this.errMsg(lastErr),
      clientIp,
      isTest,
    });
    await this.safeSettleFailure(ak, promptTokens);
    throw lastErr || AiGatewayError.upstream(`模型 ${modelName} 暂无可用渠道`);
  }

  /** 流式 chat 主路径（首字节前失败可换渠道；首字节后失败只记一次不再重试） */
  private async streamChat(
    ctx: any,
    body: any,
    ak: AiApiKeyEntity,
    modelName: string,
    requestId: string,
    started: number,
    isTest = false
  ): Promise<any> {
    const clientIp = this.clientIp(ctx);
    const route = await this.routerService.getRoute(modelName);
    const maxRetry = this.maxRetryOf(route);
    const failover = this.failoverOf(route);

    const exclude: number[] = [];
    let attempt = 0;
    let lastErr: any = null;
    let lastChannelId: number | null = null;

    for (;;) {
      const channels = await this.routerService.pick(modelName, exclude);
      const channel = channels[0];
      if (!channel) {
        lastErr =
          lastErr || AiGatewayError.upstream(`模型 ${modelName} 暂无可用渠道`);
        break;
      }
      lastChannelId = Number(channel.id);
      const upstreamBody = this.buildUpstreamBody(body, channel, requestId);
      const attemptStart = Date.now();
      let capturedUsage: NormalizedUsage | null = null;
      try {
        const res = await this.upstreamService.chatStream(
          ctx,
          channel,
          upstreamBody,
          u => {
            capturedUsage = u;
          }
        );
        await this.safeReportSuccess(channel.id, Date.now() - attemptStart);
        await this.safeRecord({
          ak,
          channelId: channel.id,
          modelName,
          requestId,
          started,
          isStream: true,
          ok: true,
          httpStatus: 200,
          usage: res.usage || EMPTY_USAGE,
          firstTokenMs: res.firstTokenMs,
          clientIp,
          isTest,
        });
        await this.safeSettle(ak, res.usage);
        // 流已正常结束（data: [DONE] 已写）
        return undefined;
      } catch (e: any) {
        if (e && e.data && e.data.afterFirstByte) {
          // 响应头已发、错误帧已写：不能换渠道，只记一次失败用量
          await this.safeRecord({
            ak,
            channelId: channel.id,
            modelName,
            requestId,
            started,
            isStream: true,
            ok: false,
            httpStatus: toOpenAIError(e).status,
            usage: capturedUsage,
            errorCode: (e && e.code) || 'AI_UPSTREAM_ERROR',
            errorMsg: this.errMsg(e),
            clientIp,
            isTest,
          });
          return undefined;
        }
        lastErr = e;
        if (!this.isRetryable(e)) {
          break;
        }
        await this.safeReportFail(channel.id);
        exclude.push(Number(channel.id));
        attempt += 1;
        if (!failover || attempt > maxRetry) {
          break;
        }
      }
    }

    // 首字节前全部失败：此时尚未向客户端写任何内容，可安全返回 JSON 错误体
    const status = toOpenAIError(lastErr).status;
    await this.safeRecord({
      ak,
      channelId: lastChannelId,
      modelName,
      requestId,
      started,
      isStream: true,
      ok: false,
      httpStatus: status,
      usage: null,
      promptTokens: this.estimatePromptTokens(body),
      errorCode: (lastErr && lastErr.code) || 'AI_UPSTREAM_ERROR',
      errorMsg: this.errMsg(lastErr),
      clientIp,
      isTest,
    });
    await this.safeSettleFailure(ak, this.estimatePromptTokens(body));
    throw lastErr || AiGatewayError.upstream(`模型 ${modelName} 暂无可用渠道`);
  }

  // ===========================================================================
  // 鉴权与参数解析
  // ===========================================================================

  /** 校验平台 Key：从 Authorization 头取 Bearer，走 keyService.verify（401 统一处理） */
  private async authenticate(ctx: any): Promise<AiApiKeyEntity> {
    const raw =
      this.getHeader(ctx, AUTHORIZATION) ||
      this.getHeader(ctx, 'authorization');
    const plain = this.extractBearer(raw);
    if (!plain) {
      throw AiGatewayError.invalidKey('缺少 API Key');
    }
    return await this.keyService.verify(plain);
  }

  /** 提取 Bearer token；兼容裸 Key */
  private extractBearer(raw?: string): string {
    if (!raw || typeof raw !== 'string') {
      return '';
    }
    const v = raw.trim();
    if (!v) {
      return '';
    }
    const m = /^Bearer\s+(.+)$/i.exec(v);
    return (m ? m[1] : v).trim();
  }

  /** 读请求头（兼容 Koa ctx.get 与原生 headers） */
  private getHeader(ctx: any, name: string): string | undefined {
    if (!ctx) return undefined;
    if (typeof ctx.get === 'function') {
      const v = ctx.get(name);
      if (v) return v;
    }
    const headers = ctx.headers || (ctx.request && ctx.request.headers);
    if (headers) {
      return headers[name.toLowerCase()] || headers[name];
    }
    return undefined;
  }

  /**
   * 客户端 IP
   * 只有直连方是本机/内网（通常是 ingress、nginx）时才信任 X-Forwarded-For，
   * 否则一律取 socket 地址，避免伪造头绕过 IP 白名单。
   * 可用 AI_TRUSTED_PROXIES 显式列出可信代理（逗号分隔，支持 *）。
   */
  private clientIp(ctx: any): string {
    const remote =
      (ctx && ctx.req && ctx.req.socket && ctx.req.socket.remoteAddress) ||
      (ctx && ctx.ip) ||
      (ctx && ctx.request && ctx.request.ip) ||
      '';
    const addr = String(remote || '').replace(/^::ffff:/, '');

    const rawTrusted = process.env.AI_TRUSTED_PROXIES || '';
    const trusted = rawTrusted
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const trustedProxy =
      trusted.length > 0
        ? trusted.some(p => p === '*' || p === addr)
        : isPrivateAddress(addr);

    if (trustedProxy) {
      const xff = this.getHeader(ctx, 'x-forwarded-for');
      if (xff) {
        const first = String(xff).split(',')[0].trim();
        if (first) return first.replace(/^::ffff:/, '');
      }
    }
    return addr;
  }

  /** 取请求里的模型名（chat/embeddings/image 用 body.model；audio 兼容表单字段） */
  private modelNameOf(body: any, ctx: any): string {
    const fromBody = body && body.model;
    if (fromBody) return String(fromBody);
    const fields = (ctx && ctx.fields) || {};
    return fields.model ? String(fields.model) : '';
  }

  /** 校验对外模型存在且启用，返回实体（404 统一处理） */
  private async resolveModel(modelName: string): Promise<AiModelEntity> {
    const m = await this.modelEntity.findOne({ where: { name: modelName } });
    if (!m || Number(m.status) !== 1) {
      throw AiGatewayError.modelNotFound(`模型 ${modelName} 不存在或未开放`);
    }
    return m;
  }

  /** 构造发给上游的 body：补 requestId、把对外模型名换成渠道真实模型名 */
  private buildUpstreamBody(
    body: any,
    channel: AiChannelEntity,
    requestId: string
  ): any {
    const cloned: any = { ...(body || {}) };
    cloned.requestId = requestId;
    if (body && body.model) {
      cloned.model = this.resolveUpstreamModel(channel, String(body.model));
    }
    return cloned;
  }

  /**
   * 对外模型名 → 渠道真实模型名。
   * 优先级：渠道 extraConfig.modelMap 显式映射 → models 里同名 → 渠道只有一个模型。
   * 都没有时**抛错**而不是猜一个：静默路由到别的模型会让客户拿到错误结果却不报错。
   */
  private resolveUpstreamModel(
    channel: AiChannelEntity,
    logical: string
  ): string {
    const mapped = this.readModelMap(channel);
    if (mapped[logical]) {
      return mapped[logical];
    }
    const list = this.parseStringArray(channel && channel.models);
    if (list.includes(logical)) return logical;
    if (list.length === 1) return list[0];
    throw AiGatewayError.upstream(
      `渠道「${channel && channel.name}」缺少 ${logical} 的模型映射，请在渠道 extraConfig.modelMap 中配置`
    );
  }

  /** 解析渠道 extraConfig.modelMap：{ "对外模型名": "上游模型名" } */
  private readModelMap(channel: AiChannelEntity): Record<string, string> {
    const raw = channel && (channel as any).extraConfig;
    if (!raw) return {};
    try {
      const conf = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const map = conf && conf.modelMap;
      if (!map || typeof map !== 'object') return {};
      const out: Record<string, string> = {};
      for (const key of Object.keys(map)) {
        const value = map[key];
        if (typeof value === 'string' && value) out[String(key)] = value;
      }
      return out;
    } catch {
      return {};
    }
  }

  /** 输出预算：优先取请求的 max_tokens，否则按 1024 兜底 */
  private outputBudgetOf(body: any): number {
    const raw = Number(body && (body.max_tokens ?? body.max_completion_tokens));
    if (Number.isFinite(raw) && raw > 0) {
      return Math.min(Math.trunc(raw), 32000);
    }
    return 1024;
  }

  /** 估算本次请求 prompt token（用于配额/限流预判） */
  private estimatePromptTokens(body: any): number {
    if (!body) return 0;
    if (Array.isArray(body.messages) && body.messages.length) {
      return estimateMessagesTokens(body.messages);
    }
    if (typeof body.input === 'string') {
      return estimateTokens(body.input);
    }
    if (Array.isArray(body.input)) {
      return body.input.reduce(
        (sum: number, x: any) => sum + estimateTokens(String(x)),
        0
      );
    }
    if (typeof body.prompt === 'string') {
      return estimateTokens(body.prompt);
    }
    return 0;
  }

  /** 解析 allowedModels：JSON 数组 / 逗号分隔 / 数组；空返回 null（=全部） */
  private parseAllowedModels(raw: any): string[] | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (Array.isArray(raw)) {
      const arr = raw.map(x => String(x).trim()).filter(Boolean);
      return arr.length ? arr : null;
    }
    const str = String(raw).trim();
    if (!str) return null;
    if (str.startsWith('[')) {
      try {
        const arr = JSON.parse(str);
        if (Array.isArray(arr)) {
          const list = arr.map(x => String(x).trim()).filter(Boolean);
          return list.length ? list : null;
        }
      } catch {
        // 落到逗号分隔解析
      }
    }
    const list = str
      .split(',')
      .map(x => x.trim())
      .filter(Boolean);
    return list.length ? list : null;
  }

  /** 解析 string JSON 数组（渠道 models），失败返回空数组 */
  private parseStringArray(raw: any): string[] {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.map(x => String(x));
    const str = String(raw).trim();
    if (!str) return [];
    try {
      const arr = JSON.parse(str);
      return Array.isArray(arr) ? arr.map(x => String(x)) : [];
    } catch {
      return str
        .split(',')
        .map(x => x.trim())
        .filter(Boolean);
    }
  }

  /** 收集 multipart 里除 file/model 外的表单字段（透传上游） */
  private pickFormFields(fields: any): Record<string, any> {
    const out: Record<string, any> = {};
    if (!fields || typeof fields !== 'object') return out;
    for (const key of Object.keys(fields)) {
      if (key === 'file' || key === 'model') continue;
      out[key] = fields[key];
    }
    return out;
  }

  // ===========================================================================
  // 路由参数与失败兜底辅助
  // ===========================================================================

  private maxRetryOf(route: any): number {
    const n = Number(route && route.maxRetry);
    return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : 1;
  }

  private failoverOf(route: any): boolean {
    if (!route) return true; // 无路由配置时默认允许兜底
    return Number(route.failover) === 1;
  }

  /**
   * 是否值得换渠道重试：只对限流（429）与服务端/网络错误（5xx）兜底。
   * 4xx 是调用方参数/权限问题，换渠道无意义且会放大上游成本。
   */
  private isRetryable(e: any): boolean {
    const status = toOpenAIError(e).status;
    return status === 429 || status >= 500;
  }

  private errMsg(e: any): string {
    const msg = (e && (e.message || e.msg)) || '上游服务异常';
    return String(msg).slice(0, 500);
  }

  // ===========================================================================
  // 计量与熔断上报（失败不影响主流程）
  // ===========================================================================

  /** 幂等写用量；异常吞掉，绝不因记账失败影响响应 */
  private async safeRecord(o: UsageRecordOptions): Promise<void> {
    try {
      const usage = o.usage || EMPTY_USAGE;
      const promptTokens =
        usage.prompt_tokens != null
          ? Number(usage.prompt_tokens)
          : Number(o.promptTokens) || 0;
      const completionTokens = Number(usage.completion_tokens) || 0;
      const totalTokens =
        usage.total_tokens != null
          ? Number(usage.total_tokens)
          : promptTokens + completionTokens;
      const extraUsage = o.extraUsage;
      await this.usageService.record({
        requestId: o.requestId,
        teamId: o.ak ? o.ak.teamId : null,
        memberId: o.ak ? o.ak.memberId : null,
        apiKeyId: o.ak ? o.ak.id : null,
        channelId: o.channelId ?? null,
        modelName: o.modelName,
        promptTokens,
        completionTokens,
        totalTokens,
        extraUsage: (usage as any).estimated
          ? { ...(extraUsage || {}), estimated: true }
          : extraUsage,
        duration: Date.now() - o.started,
        firstTokenMs: o.firstTokenMs ?? null,
        isStream: o.isStream ? 1 : 0,
        httpStatus: o.httpStatus ?? null,
        status: o.ok ? 1 : 0,
        errorCode: o.errorCode ?? null,
        errorMsg: o.errorMsg ?? null,
        clientIp: o.clientIp ?? null,
        isTest: o.isTest ? 1 : 0,
      });
    } catch {
      // 记账失败不影响请求
    }
  }

  /**
   * 是否测试调用：请求头 X-AI-Test / x-ai-test 为 1|true
   * 测试调用同样记账，明细里 isTest=1，可筛选
   */
  private isTestRequest(ctx: any): boolean {
    const h = (ctx && (ctx.headers || ctx.header)) || {};
    const raw = h['x-ai-test'] ?? h['X-AI-Test'];
    if (raw === undefined || raw === null) {
      return false;
    }
    const v = String(raw).trim().toLowerCase();
    return v === '1' || v === 'true' || v === 'yes';
  }

  /**
   * 结算配额：预占过就多退少补，没预占（不限配额）就按实际累加。
   * 结算后清掉预占标记，避免重复结算。
   */
  private async safeSettle(
    ak: AiApiKeyEntity,
    usage?: NormalizedUsage | null
  ): Promise<void> {
    try {
      const reserved = Number((ak as any).__reserved) || 0;
      const total = usage ? Number(usage.total_tokens) || 0 : 0;
      (ak as any).__reserved = 0;
      if (reserved > 0) {
        await this.keyService.settleTokens(ak.id, reserved, total);
      } else if (total > 0) {
        await this.keyService.addUsedTokens(ak.id, total);
      }
    } catch {
      // 计量异常不影响响应
    }
  }

  /**
   * 失败结算：按 prompt 估算退掉多余的预占，避免失败请求把配额永久吃掉。
   */
  private async safeSettleFailure(
    ak: AiApiKeyEntity,
    fallbackTokens: number
  ): Promise<void> {
    try {
      const reserved = Number((ak as any).__reserved) || 0;
      if (!reserved) {
        return;
      }
      (ak as any).__reserved = 0;
      await this.keyService.settleTokens(ak.id, reserved, fallbackTokens || 0);
    } catch {
      // 忽略
    }
  }

  /** 原子累加已用 token（配额统计）；异常吞掉 */
  private async safeAddUsedTokens(
    keyId: number,
    usage?: NormalizedUsage | null
  ): Promise<void> {
    try {
      const total = usage ? Number(usage.total_tokens) || 0 : 0;
      if (total > 0) {
        await this.keyService.addUsedTokens(keyId, total);
      }
    } catch {
      // 忽略
    }
  }

  private async safeReportSuccess(
    channelId: number,
    latencyMs?: number
  ): Promise<void> {
    try {
      await this.routerService.reportSuccess(channelId, latencyMs);
    } catch {
      // 忽略
    }
  }

  private async safeReportFail(channelId: number): Promise<void> {
    try {
      await this.routerService.reportFail(channelId);
    } catch {
      // 忽略
    }
  }
}
