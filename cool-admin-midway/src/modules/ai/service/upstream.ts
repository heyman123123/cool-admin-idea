import { Inject, Provide } from '@midwayjs/core';
import axios from 'axios';
import * as fs from 'fs';
import { AiChannelEntity } from '../entity/channel';
import { AiCryptoService } from './crypto';
import { estimateMessagesTokens, estimateTokens } from '../utils/tokens';
import { AiGatewayError, buildOpenAIErrorBody } from '../utils/openai-error';
import {
  endSSE,
  initSSE,
  startSSEHeartbeat,
  writeSSE,
  writeSSEError,
} from '../utils/sse';

/** 默认上游超时（ms） */
const DEFAULT_TIMEOUT = 60000;
/** 上游错误体截取最大长度，避免内存/日志膨胀 */
const MAX_ERR_TEXT = 2000;

/** 归一化后的 usage（OpenAI 字段 + estimated 标记） */
export interface NormalizedUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  /** true=上游未返回 usage，由本地估算兜底 */
  estimated: boolean;
  /** 上游 usage 其它字段（如 completion_tokens_details）原样保留 */
  [key: string]: any;
}

/** 非流式调用返回 */
export interface AiChatResult {
  data: any;
  usage: NormalizedUsage;
}

/** 流式调用返回 */
export interface AiChatStreamResult {
  usage: NormalizedUsage;
  /** 首块到达耗时（ms）；无任何内容块时为总耗时 */
  firstTokenMs: number;
}

/** 上游额度窗口（Magpie / 兼容厂商） */
export interface AiQuotaWindow {
  name: string;
  /** 已用百分比 0-100 */
  used?: number;
  /** 剩余百分比 0-100 */
  remaining?: number;
  display?: string;
  /** 已用绝对量（credits / tokens，从 amount 或 display 解析） */
  usedAmount?: number;
  /** 总额度绝对量 */
  limitAmount?: number;
  /** 剩余绝对量 = limit - used */
  remainAmount?: number;
  balance?: number | string | null;
  unit?: string;
  resetsAt?: string | null;
  unlimited?: boolean;
}

/** 上游额度条目 */
export interface AiQuotaItem {
  provider?: string;
  name?: string;
  kind?: string;
  user?: string;
  plan?: string;
  balance?: string | null;
  windows: AiQuotaWindow[];
}

/** 按模型拆分的上游用量 */
export interface AiVendorModelUsage {
  id: string;
  name?: string;
  provider?: string;
  model?: string;
  calls: number;
  input: number;
  output: number;
  totalTokens: number;
}

/** 上游计量快照（用量 + 剩余额度） */
export interface AiVendorMeter {
  /** Magpie 等网关周期用量；无则 null */
  usage: {
    period?: string;
    calls?: number;
    input?: number;
    output?: number;
    totalTokens?: number;
    cost?: number;
    credits?: number;
  } | null;
  /** 按模型拆分的用量（Magpie by=model） */
  models: AiVendorModelUsage[];
  quotas: AiQuotaItem[];
  /** 列表一眼可读：已用 Tokens + 剩余摘要 */
  usedTokens: number;
  remainSummary: string;
  /** 列表/检测结果用的一行摘要 */
  summary: string;
  source?: string;
}

/** 连通性测试结果 */
export interface AiTestConnectResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
  /** 厂商用量/剩余额度（探测到才有） */
  meter?: AiVendorMeter | null;
}

/** 上传文件入参（兼容 Buffer / 临时文件路径 / 流 / midwayjs upload 文件对象） */
export interface AiTranscribeFile {
  buffer?: Buffer | Uint8Array;
  data?: Buffer;
  path?: string;
  stream?: any;
  filename?: string;
  mimetype?: string;
  model?: string;
  requestId?: string;
  fields?: Record<string, any>;
}

/**
 * 拼接上游 URL：baseUrl 去尾斜杠 + path 补前导斜杠。
 * 约定 baseUrl 已包含版本段（如 https://api.openai.com/v1）。
 */
export function joinUpstreamUrl(baseUrl: string, path: string): string {
  if (!baseUrl) {
    throw AiGatewayError.upstream('渠道未配置上游 BaseURL');
  }
  const base = String(baseUrl).replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : '/' + path;
  return base + p;
}

/** 剥离内部字段（requestId / 下划线私有键），避免污染上游请求体 */
export function sanitizeBody(body: any): any {
  if (!body || typeof body !== 'object') {
    return body;
  }
  const out: any = {};
  for (const key of Object.keys(body)) {
    if (key === 'requestId' || key.startsWith('_')) {
      continue;
    }
    out[key] = body[key];
  }
  return out;
}

/** 从 body 中提取 prompt 文本（chat messages / embeddings input / completions prompt） */
export function extractPromptText(body: any): string {
  if (!body) {
    return '';
  }
  if (Array.isArray(body.messages)) {
    return body.messages
      .map((m: any) => (typeof m?.content === 'string' ? m.content : ''))
      .join('\n');
  }
  if (typeof body.input === 'string') {
    return body.input;
  }
  if (Array.isArray(body.input)) {
    return body.input.map((x: any) => String(x)).join('\n');
  }
  if (typeof body.prompt === 'string') {
    return body.prompt;
  }
  return '';
}

/** 从非流式上游响应提取 completion 文本（用于 usage 兜底估算） */
export function extractCompletionText(data: any): string {
  if (!data || !Array.isArray(data.choices)) {
    return '';
  }
  return data.choices
    .map((c: any) => c?.message?.content || c?.delta?.content || '')
    .join('');
}

function toNumOrNull(v: any): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * 归一化 usage：
 * - 上游给了 usage（prompt/completion/total 任一存在）→ 以之为准，estimated=false；
 * - 上游未给（流式常见）→ 用 utils/tokens 估算兜底并标记 estimated=true（AC-5）。
 */
export function normalizeUsage(
  rawUsage: any,
  body: any,
  completionText: string
): NormalizedUsage {
  const p = toNumOrNull(rawUsage?.prompt_tokens);
  const c = toNumOrNull(rawUsage?.completion_tokens);
  const t = toNumOrNull(rawUsage?.total_tokens);
  if (p !== null || c !== null || t !== null) {
    const prompt = p ?? 0;
    const completion = c ?? 0;
    return {
      ...rawUsage,
      prompt_tokens: prompt,
      completion_tokens: completion,
      total_tokens: t ?? prompt + completion,
      estimated: false,
    };
  }
  const promptTokens =
    Array.isArray(body?.messages) && body.messages.length
      ? estimateMessagesTokens(body.messages)
      : estimateTokens(extractPromptText(body));
  const completionTokens = estimateTokens(completionText || '');
  return {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: promptTokens + completionTokens,
    estimated: true,
  };
}

/** 从错误响应文本里尽量提取可读错误 message */
function extractErrMessage(text: string): string {
  if (!text) {
    return '';
  }
  try {
    const obj = JSON.parse(text);
    const msg =
      obj?.error?.message ||
      (typeof obj?.error === 'string' ? obj.error : '') ||
      obj?.message ||
      '';
    if (msg) {
      return String(msg).slice(0, MAX_ERR_TEXT);
    }
  } catch {
    // 非 JSON，直接返回原文
  }
  return String(text).slice(0, MAX_ERR_TEXT);
}

/**
 * 上游适配服务：所有上游调用的唯一出口（避免适配漂移）
 *
 * - 非流式 chat / embeddings / images / models：axios JSON 调用
 * - 流式 chat：axios responseType=stream，解析 SSE 后经 utils/sse 直写 ctx.res
 * - multipart：/audio/transcriptions 透传上传文件
 * - 厂商 Key 只在此处解密使用，内存用完即弃，不写日志
 */
@Provide()
export class AiUpstreamService {
  @Inject()
  crypto: AiCryptoService;

  // ============================ 公共出口 ============================

  /**
   * 非流式 chat 补全：POST {baseUrl}/chat/completions
   * 原样透传上游 JSON（含 usage），字段与 OpenAI 一致（AC-3）。
   */
  async chat(channel: AiChannelEntity, body: any): Promise<AiChatResult> {
    const requestId = body?.requestId;
    const payload: any = { ...sanitizeBody(body), stream: false };
    delete payload.stream_options;

    const res = await this.postJson(
      channel,
      '/chat/completions',
      payload,
      requestId
    );
    const data = res.data;
    const usage = normalizeUsage(
      data?.usage,
      body,
      extractCompletionText(data)
    );
    return { data, usage };
  }

  /**
   * 流式 chat 补全（AC-4）：把上游 SSE 逐帧转发给客户端。
   *
   * 约定：
   * - 首字节前失败 → 抛 AiGatewayError（此时尚未写头），网关可换渠道重试；
   * - 首字节后失败 → 流内写一条 error 帧 + [DONE]，然后 reject（携带 afterFirstByte），
   *   网关应据此只记一次失败用量、不再重复写响应；
   * - usage：优先取上游最后一块 usage（include_usage），缺失则本地估算。
   */
  async chatStream(
    ctx: any,
    channel: AiChannelEntity,
    body: any,
    onUsage: (u: NormalizedUsage) => void
  ): Promise<AiChatStreamResult> {
    const requestId = body?.requestId;
    const payload: any = {
      ...sanitizeBody(body),
      stream: true,
      stream_options: {
        ...(body?.stream_options || {}),
        include_usage: true,
      },
    };
    const url = joinUpstreamUrl(channel.baseUrl, '/chat/completions');
    const started = Date.now();

    // 1) 先发起上游请求（responseType=stream 在收到响应头时即 resolve），
    //    首字节前失败在此抛出，此时尚未向客户端写任何内容，网关可换渠道。
    // 客户端断开时中止上游：否则上游还在生成、还在计费，钱照扣但收不到
    const controller = new AbortController();
    let clientGone = false;
    const onClientClose = () => {
      if (ctx?.res?.writableEnded) {
        return;
      }
      clientGone = true;
      try {
        controller.abort();
      } catch {
        // 忽略
      }
      try {
        response?.data?.destroy();
      } catch {
        // 忽略
      }
    };
    if (ctx?.res?.once) {
      ctx.res.once('close', onClientClose);
    }
    const cleanup = () => {
      if (ctx?.res?.off) {
        ctx.res.off('close', onClientClose);
      }
    };

    let response: any;
    try {
      response = await axios.request({
        url,
        method: 'POST',
        data: payload,
        headers: this.buildJsonHeaders(channel, requestId),
        responseType: 'stream',
        timeout: this.timeoutOf(channel),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        validateStatus: () => true,
        signal: controller.signal,
      });
    } catch (e) {
      cleanup();
      if (clientGone) {
        throw new AiGatewayError('AI_UPSTREAM_ERROR', '客户端已断开连接', 499, {
          clientAborted: true,
        });
      }
      this.toGatewayError(e);
    }

    if (response.status < 200 || response.status >= 300) {
      const text = await this.readStreamText(response.data);
      const msg = extractErrMessage(text) || `上游返回 HTTP ${response.status}`;
      throw new AiGatewayError('AI_UPSTREAM_ERROR', msg, 502, {
        upstreamStatus: response.status,
      });
    }

    // 2) 上游已 200：建立 SSE 直写，开始转发
    initSSE(ctx);
    const stopHeartbeat = startSSEHeartbeat(ctx);

    const stream = response.data;
    let buffer = '';
    let firstTokenMs = -1;
    let rawUsage: any = null;
    let completionText = '';
    let settled = false;

    return new Promise<AiChatStreamResult>((resolve, reject) => {
      const finalize = () => {
        if (settled) {
          return;
        }
        settled = true;
        stopHeartbeat();
        cleanup();
        const usage = normalizeUsage(rawUsage, body, completionText);
        if (firstTokenMs < 0) {
          firstTokenMs = Date.now() - started;
        }
        try {
          onUsage && onUsage(usage);
        } catch {
          // 计量回调异常不影响收尾
        }
        try {
          endSSE(ctx);
        } catch {
          // 连接可能已断开
        }
        resolve({ usage, firstTokenMs });
      };

      const failAfterFirstByte = (err: any) => {
        if (settled) {
          return;
        }
        settled = true;
        stopHeartbeat();
        cleanup();
        const usage = normalizeUsage(rawUsage, body, completionText);
        try {
          onUsage && onUsage(usage);
        } catch {
          // 忽略
        }
        try {
          writeSSEError(
            ctx,
            buildOpenAIErrorBody(this.errText(err), 'AI_UPSTREAM_ERROR')
          );
          endSSE(ctx);
        } catch {
          // 忽略
        }
        reject(
          new AiGatewayError('AI_UPSTREAM_ERROR', this.errText(err), 502, {
            afterFirstByte: true,
          })
        );
      };

      const handleLine = (rawLine: string) => {
        const line = rawLine.replace(/\r$/, '');
        if (line === '' || line.startsWith(':')) {
          return; // 空行/注释帧
        }
        if (!line.startsWith('data:')) {
          return; // event:/id: 等非数据行忽略（OpenAI 不使用）
        }
        const content = line.slice(5).trimStart();
        if (content === '[DONE]') {
          finalize();
          return;
        }
        if (firstTokenMs < 0 && content) {
          firstTokenMs = Date.now() - started;
        }
        try {
          const obj = JSON.parse(content);
          if (obj && obj.usage) {
            rawUsage = obj.usage;
          }
          if (obj && Array.isArray(obj.choices)) {
            for (const c of obj.choices) {
              const d = c?.delta || c?.message;
              if (d && typeof d.content === 'string') {
                completionText += d.content;
              }
            }
          }
        } catch {
          // 非 JSON 帧：原样转发，不参与累计
        }
        try {
          writeSSE(ctx, content);
        } catch {
          // 写失败说明连接已断，交由 error/end 事件收尾
        }
      };

      stream.on('data', (chunk: any) => {
        if (settled) {
          return;
        }
        buffer += Buffer.isBuffer(chunk)
          ? chunk.toString('utf8')
          : String(chunk);
        let idx: number;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          handleLine(line);
          if (settled) {
            return;
          }
        }
      });

      stream.on('end', () => {
        if (settled) {
          return;
        }
        if (buffer) {
          handleLine(buffer);
          buffer = '';
        }
        finalize();
      });

      stream.on('error', (err: any) => {
        // 客户端主动断开：不再往死连接写错误帧，按已完成收尾（用量仍被记录）
        if (clientGone) {
          finalize();
          return;
        }
        failAfterFirstByte(err);
      });
    });
  }

  /**
   * Embeddings：POST {baseUrl}/embeddings
   */
  async embedding(channel: AiChannelEntity, body: any): Promise<AiChatResult> {
    const requestId = body?.requestId;
    const res = await this.postJson(
      channel,
      '/embeddings',
      sanitizeBody(body),
      requestId
    );
    const data = res.data;
    const usage = normalizeUsage(data?.usage, body, '');
    return { data, usage };
  }

  /**
   * 列出上游模型：GET {baseUrl}/models
   * Magpie 默认只回 chat；传 kind=all 才会带上 image/embedding/video 等
   * （见 https://usemagpie.ai/docs/integrate ；OpenAI 官方会忽略未知 query）
   */
  async listModels(
    channel: AiChannelEntity,
    options?: { kind?: string }
  ): Promise<any> {
    const kind =
      options && options.kind !== undefined ? options.kind : 'all';
    const url = joinUpstreamUrl(channel.baseUrl, '/models');
    const headers = this.buildAuthHeaders(channel);
    const timeout = this.timeoutOf(channel);
    try {
      const res = await axios.get(url, {
        headers,
        timeout,
        params: kind ? { kind } : undefined,
      });
      return res.data;
    } catch (e) {
      // 少数网关不认 kind 参数（400）时回退到无参列表，避免 Magpie 以外源拉空
      if (kind) {
        try {
          const res = await axios.get(url, { headers, timeout });
          return res.data;
        } catch {
          // 回退也失败则走原错误
        }
      }
      this.toGatewayError(e);
    }
  }

  /**
   * 文生图：POST {baseUrl}/images/generations（P1）
   */
  async image(channel: AiChannelEntity, body: any): Promise<any> {
    const requestId = body?.requestId;
    const res = await this.postJson(
      channel,
      '/images/generations',
      sanitizeBody(body),
      requestId
    );
    return res.data;
  }

  /**
   * 语音转写：POST {baseUrl}/audio/transcriptions（multipart，P1）
   * file 兼容 Buffer / 临时文件 path / 流 / midwayjs upload 文件对象。
   */
  async transcribe(
    channel: AiChannelEntity,
    file: AiTranscribeFile | any
  ): Promise<any> {
    const f: any = file || {};
    const buffer = await this.resolveAudioBuffer(f);
    if (!buffer || buffer.length === 0) {
      throw AiGatewayError.upstream('transcribe: 缺少音频文件');
    }
    const FormDataCtor: any = (globalThis as any).FormData;
    const BlobCtor: any = (globalThis as any).Blob;
    if (!FormDataCtor || !BlobCtor) {
      throw AiGatewayError.upstream(
        'transcribe: 当前运行时不支持 multipart 表单'
      );
    }
    const form: any = new FormDataCtor();
    if (f.model) {
      form.append('model', String(f.model));
    }
    if (f.fields && typeof f.fields === 'object') {
      for (const key of Object.keys(f.fields)) {
        form.append(key, String(f.fields[key]));
      }
    }
    form.append(
      'file',
      new BlobCtor([buffer], {
        type: f.mimetype || 'application/octet-stream',
      }),
      f.filename || 'audio.mp3'
    );

    try {
      const res = await axios.post(
        joinUpstreamUrl(channel.baseUrl, '/audio/transcriptions'),
        form,
        {
          // 不手写 Content-Type，交给 axios 依据 FormData 生成 multipart 边界
          headers: this.buildAuthHeaders(channel, f.requestId),
          timeout: this.timeoutOf(channel),
          maxBodyLength: Infinity,
          maxContentLength: Infinity,
        }
      );
      return res.data;
    } catch (e) {
      this.toGatewayError(e);
    }
  }

  /**
   * 连通性测试：解密 Key 调上游 /models，返回 ok/latencyMs/error（不抛异常）。
   * 成功后额外探测 Magpie `/v1/magpie/usage` + `/v1/magpie/quotas`（有则带回 meter）。
   */
  async testConnect(channel: AiChannelEntity): Promise<AiTestConnectResult> {
    const started = Date.now();
    try {
      await axios.get(joinUpstreamUrl(channel.baseUrl, '/models'), {
        headers: this.buildAuthHeaders(channel),
        timeout: Math.min(this.timeoutOf(channel), 15000),
      });
      const latencyMs = Date.now() - started;
      const meter = await this.fetchVendorMeter(channel);
      return { ok: true, latencyMs, meter };
    } catch (e) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        error: this.errText(e).slice(0, 200),
      };
    }
  }

  /**
   * 拉取上游计量/剩余额度（Magpie 优先；不支持则返回 null，不抛异常）
   * Magpie：`/v1/magpie/usage?by=model`、`/v1/magpie/quotas`；baseUrl 是否含 /v1 都会尝试。
   */
  async fetchVendorMeter(
    channel: AiChannelEntity
  ): Promise<AiVendorMeter | null> {
    const headers = this.buildAuthHeaders(channel);
    const timeout = Math.min(this.timeoutOf(channel), 12000);
    // by=model：总量 + 按模型拆分；失败再退回无参 usage
    let usage = await this.tryGetFirstJson(
      this.magpieCandidateUrls(channel.baseUrl, '/magpie/usage?by=model'),
      headers,
      timeout
    );
    if (!usage) {
      usage = await this.tryGetFirstJson(
        this.magpieCandidateUrls(channel.baseUrl, '/magpie/usage'),
        headers,
        timeout
      );
    }
    const quotasRaw = await this.tryGetFirstJson(
      this.magpieCandidateUrls(channel.baseUrl, '/magpie/quotas?kept=1'),
      headers,
      timeout
    );
    if (!usage && !quotasRaw) {
      return null;
    }
    const quotas = this.normalizeQuotas(quotasRaw);
    const usageNorm = this.normalizeMagpieUsage(usage);
    const models = this.normalizeModelUsage(usage);
    const usedTokens = Number(usageNorm?.totalTokens) || 0;
    const remainSummary = this.buildRemainSummary(quotas);
    const summary = this.buildMeterSummary(usageNorm, quotas, remainSummary);
    return {
      usage: usageNorm,
      models,
      quotas,
      usedTokens,
      remainSummary,
      summary,
      source: 'magpie',
    };
  }

  /**
   * Magpie 路径候选：baseUrl 已带 /v1 时只拼 `/magpie/...`；
   * 否则同时试 `/v1/magpie/...` 与 `/magpie/...`（/models 无前缀可通，计量接口通常要 /v1）
   */
  private magpieCandidateUrls(baseUrl: string, magpiePath: string): string[] {
    const path = magpiePath.startsWith('/') ? magpiePath : '/' + magpiePath;
    const base = String(baseUrl || '').replace(/\/+$/, '');
    const urls = [joinUpstreamUrl(base, path)];
    if (!/\/v1$/i.test(base)) {
      urls.unshift(joinUpstreamUrl(base, '/v1' + path));
    }
    return Array.from(new Set(urls));
  }

  private async tryGetFirstJson(
    urls: string[],
    headers: Record<string, string>,
    timeout: number
  ): Promise<any | null> {
    for (const url of urls) {
      const data = await this.tryGetJson(url, headers, timeout);
      if (data != null) {
        return data;
      }
    }
    return null;
  }

  /** GET JSON，非 2xx / 网络错误返回 null */
  private async tryGetJson(
    url: string,
    headers: Record<string, string>,
    timeout: number
  ): Promise<any | null> {
    try {
      const res = await axios.get(url, { headers, timeout, validateStatus: () => true });
      if (res.status < 200 || res.status >= 300) {
        return null;
      }
      return res.data;
    } catch {
      return null;
    }
  }

  private normalizeMagpieUsage(raw: any): AiVendorMeter['usage'] {
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    const input = Number(raw.input) || 0;
    const output = Number(raw.output) || 0;
    return {
      period: raw.period ? String(raw.period) : undefined,
      calls: Number(raw.calls) || 0,
      input,
      output,
      totalTokens: input + output,
      cost: raw.cost != null ? Number(raw.cost) : undefined,
      credits: raw.credits != null ? Number(raw.credits) : undefined,
    };
  }

  /** Magpie usage：models / by.model / by[] → 按模型用量（取前 50，按 totalTokens 降序） */
  private normalizeModelUsage(raw: any): AiVendorModelUsage[] {
    if (!raw || typeof raw !== 'object') {
      return [];
    }
    let list: any[] = [];
    if (Array.isArray(raw.models)) {
      list = raw.models;
    } else if (Array.isArray(raw.by)) {
      list = raw.by;
    } else if (raw.by && Array.isArray(raw.by.model)) {
      list = raw.by.model;
    }
    const rows = list
      .map((m: any) => {
        const input = Number(m?.input) || 0;
        const output = Number(m?.output) || 0;
        return {
          id: String(m?.id || m?.name || m?.model || ''),
          name: m?.name ? String(m.name) : undefined,
          provider: m?.provider ? String(m.provider) : undefined,
          model: m?.model ? String(m.model) : undefined,
          calls: Number(m?.calls) || 0,
          input,
          output,
          totalTokens: input + output,
        } as AiVendorModelUsage;
      })
      .filter(m => m.id);
    rows.sort((a, b) => b.totalTokens - a.totalTokens);
    return rows.slice(0, 50);
  }

  private normalizeQuotas(raw: any): AiQuotaItem[] {
    const list = Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw)
        ? raw
        : [];
    return list.map((item: any) => {
      const windows = Array.isArray(item?.windows) ? item.windows : [];
      return {
        provider: item?.provider ? String(item.provider) : undefined,
        name: item?.name ? String(item.name) : undefined,
        kind: item?.kind ? String(item.kind) : undefined,
        user: item?.user ? String(item.user) : undefined,
        plan: item?.plan ? String(item.plan) : undefined,
        balance: item?.balance ?? null,
        windows: windows.map((w: any) => this.normalizeQuotaWindow(w)),
      } as AiQuotaItem;
    });
  }

  private normalizeQuotaWindow(w: any): AiQuotaWindow {
    const display = w?.display ? String(w.display) : undefined;
    const parsed = this.parseDisplayAmount(display);
    const usedAmount =
      w?.amount != null && Number.isFinite(Number(w.amount))
        ? Number(w.amount)
        : parsed?.used;
    const limitAmount =
      w?.limit != null && Number.isFinite(Number(w.limit))
        ? Number(w.limit)
        : parsed?.limit;
    let remainAmount: number | undefined;
    if (
      limitAmount != null &&
      usedAmount != null &&
      Number.isFinite(limitAmount) &&
      Number.isFinite(usedAmount)
    ) {
      remainAmount = Math.max(0, limitAmount - usedAmount);
    } else if (w?.balance != null && typeof w.balance === 'number') {
      remainAmount = Number(w.balance);
    }
    return {
      name: String(w?.name || '额度'),
      used: w?.used != null ? Number(w.used) : undefined,
      remaining: w?.remaining != null ? Number(w.remaining) : undefined,
      display,
      usedAmount,
      limitAmount,
      remainAmount,
      balance: w?.balance ?? null,
      unit: w?.unit ? String(w.unit) : undefined,
      resetsAt: w?.resetsAt ? String(w.resetsAt) : null,
      unlimited: !!w?.unlimited,
    };
  }

  /** 解析 "2783.79 / 4300" → { used, limit } */
  private parseDisplayAmount(
    display?: string
  ): { used: number; limit: number } | null {
    if (!display) {
      return null;
    }
    const m = String(display)
      .replace(/,/g, '')
      .match(/([\d.]+)\s*\/\s*([\d.]+)/);
    if (!m) {
      return null;
    }
    const used = Number(m[1]);
    const limit = Number(m[2]);
    if (!Number.isFinite(used) || !Number.isFinite(limit)) {
      return null;
    }
    return { used, limit };
  }

  /** 剩余额度摘要（不含已用 token，单独一列展示） */
  private buildRemainSummary(quotas: AiQuotaItem[]): string {
    const parts: string[] = [];
    for (const q of quotas.slice(0, 6)) {
      const label = [q.name || q.provider, q.user].filter(Boolean).join(' ');
      // 优先取带绝对量的窗口（Total credits / display），否则取剩余百分比
      const win =
        q.windows.find(
          w =>
            !w.unlimited &&
            (w.remainAmount != null || w.display) &&
            /total|credits|token/i.test(w.name || '')
        ) ||
        q.windows.find(
          w => !w.unlimited && (w.remainAmount != null || w.display)
        ) ||
        q.windows.find(w => w.remaining != null && !w.unlimited) ||
        q.windows[0];
      if (!win) {
        if (q.balance) {
          parts.push(`${label || '账户'} 余额 ${q.balance}`);
        }
        continue;
      }
      if (win.unlimited) {
        parts.push(`${label || '账户'} 不限`);
      } else if (win.remainAmount != null && win.limitAmount != null) {
        const unit = win.unit ? ` ${win.unit}` : '';
        parts.push(
          `${label || '账户'} 剩余 ${this.fmtNum(win.remainAmount)}/${this.fmtNum(win.limitAmount)}${unit}`
        );
      } else if (win.display) {
        parts.push(`${label || '账户'} ${win.display}`);
      } else if (win.remaining != null) {
        parts.push(
          `${label || '账户'} 剩余 ${Math.round(Number(win.remaining))}%`
        );
      } else if (win.balance != null) {
        parts.push(`${label || '账户'} 余额 ${win.balance}`);
      }
    }
    return parts.join('；').slice(0, 240);
  }

  /** 生成一行可读摘要：已用 Tokens + 剩余 */
  private buildMeterSummary(
    usage: AiVendorMeter['usage'],
    _quotas: AiQuotaItem[],
    remainSummary: string
  ): string {
    const parts: string[] = [];
    if (usage) {
      const tok = Number(usage.totalTokens) || 0;
      parts.push(
        `已用 ${this.fmtNum(tok)} Tokens（${usage.period || '周期'}）`
      );
    }
    if (remainSummary) {
      parts.push(remainSummary);
    }
    return parts.join(' · ').slice(0, 255);
  }

  private fmtNum(n: number): string {
    const v = Number(n);
    if (!Number.isFinite(v)) {
      return '0';
    }
    if (Math.abs(v) >= 1000) {
      return Math.round(v).toLocaleString('en-US');
    }
    return String(Math.round(v * 100) / 100);
  }

  // ============================ 私有实现 ============================

  /** 统一 POST JSON 上游并做错误归一化 */
  private async postJson(
    channel: AiChannelEntity,
    path: string,
    payload: any,
    requestId?: string
  ): Promise<any> {
    try {
      return await axios.post(joinUpstreamUrl(channel.baseUrl, path), payload, {
        headers: this.buildJsonHeaders(channel, requestId),
        timeout: this.timeoutOf(channel),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      });
    } catch (e) {
      this.toGatewayError(e);
    }
  }

  /** 解密渠道厂商 Key（唯一解密点） */
  private resolveKey(channel: AiChannelEntity): string {
    if (!channel || !channel.apiKeyCipher) {
      throw AiGatewayError.upstream('渠道未配置厂商 Key');
    }
    try {
      return this.crypto.decrypt(channel.apiKeyCipher);
    } catch (e: any) {
      throw AiGatewayError.upstream(`厂商 Key 解密失败：${e?.message || e}`);
    }
  }

  /** 解析渠道 extraConfig（JSON 字符串或对象） */
  private parseExtra(raw: any): any {
    if (!raw) {
      return null;
    }
    if (typeof raw === 'object') {
      return raw;
    }
    try {
      return JSON.parse(String(raw));
    } catch {
      return null;
    }
  }

  /** 鉴权头：Bearer 明文 Key + 可选 requestId + extraConfig.headers 覆盖 */
  private buildAuthHeaders(
    channel: AiChannelEntity,
    requestId?: string
  ): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.resolveKey(channel)}`,
      Accept: 'application/json',
    };
    if (requestId) {
      headers['X-Request-Id'] = String(requestId);
    }
    const extra = this.parseExtra(channel?.extraConfig);
    if (extra && extra.headers && typeof extra.headers === 'object') {
      Object.assign(headers, extra.headers);
    }
    return headers;
  }

  /** JSON 请求头 */
  private buildJsonHeaders(
    channel: AiChannelEntity,
    requestId?: string
  ): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      ...this.buildAuthHeaders(channel, requestId),
    };
  }

  /** 渠道超时（ms），非法值回落默认 */
  private timeoutOf(channel: AiChannelEntity): number {
    const t = Number(channel?.timeout);
    return Number.isFinite(t) && t > 0 ? t : DEFAULT_TIMEOUT;
  }

  /** 任意上游错误 → AiGatewayError（超时 504，其余 502 并保留上游状态码） */
  private toGatewayError(err: any): never {
    if (err instanceof AiGatewayError) {
      throw err;
    }
    const code = err?.code;
    const message = String(err?.message || '');
    if (
      code === 'ECONNABORTED' ||
      code === 'ETIMEDOUT' ||
      code === 'ERR_CANCELED' ||
      /timeout/i.test(message)
    ) {
      throw AiGatewayError.timeout(this.errText(err));
    }
    const upstreamStatus = err?.response?.status;
    throw new AiGatewayError('AI_UPSTREAM_ERROR', this.errText(err), 502, {
      upstreamStatus,
    });
  }

  /** 提取可读错误文本 */
  private errText(err: any): string {
    if (!err) {
      return '上游请求失败';
    }
    const data = err.response?.data;
    if (typeof data === 'string') {
      return (extractErrMessage(data) || data).slice(0, MAX_ERR_TEXT);
    }
    if (data && typeof data === 'object') {
      const msg = extractErrMessageSafe(data);
      if (msg) {
        return msg;
      }
    }
    return String(err.message || err).slice(0, MAX_ERR_TEXT);
  }

  /** 读取（错误）流响应体文本 */
  private readStreamText(stream: any): Promise<string> {
    return new Promise<string>(resolve => {
      if (!stream || typeof stream.on !== 'function') {
        resolve('');
        return;
      }
      let text = '';
      try {
        stream.on('data', (chunk: any) => {
          if (text.length < MAX_ERR_TEXT) {
            text += Buffer.isBuffer(chunk)
              ? chunk.toString('utf8')
              : String(chunk);
          }
        });
        stream.on('end', () => resolve(text.slice(0, MAX_ERR_TEXT)));
        stream.on('error', () => resolve(text.slice(0, MAX_ERR_TEXT)));
      } catch {
        resolve(text.slice(0, MAX_ERR_TEXT));
      }
    });
  }

  /** 解析音频入参为 Buffer */
  private async resolveAudioBuffer(f: any): Promise<Buffer | null> {
    if (Buffer.isBuffer(f)) {
      return f;
    }
    if (f.buffer && Buffer.isBuffer(f.buffer)) {
      return f.buffer;
    }
    if (f.buffer instanceof Uint8Array) {
      return Buffer.from(f.buffer);
    }
    if (f.data && Buffer.isBuffer(f.data)) {
      return f.data;
    }
    if (typeof f.path === 'string') {
      try {
        return await fs.promises.readFile(f.path);
      } catch {
        return null;
      }
    }
    if (f.stream && typeof f.stream.on === 'function') {
      return this.collectStream(f.stream);
    }
    return null;
  }

  /** 收集可读流为 Buffer */
  private collectStream(stream: any): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: any) =>
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
      );
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }
}

/** 从错误体对象提取 message（不抛错） */
function extractErrMessageSafe(obj: any): string {
  try {
    const msg =
      obj?.error?.message ||
      (typeof obj?.error === 'string' ? obj.error : '') ||
      obj?.message ||
      '';
    return msg ? String(msg).slice(0, MAX_ERR_TEXT) : '';
  } catch {
    return '';
  }
}
