import { InjectClient, Provide } from '@midwayjs/core';
import { CachingFactory, MidwayCache } from '@midwayjs/cache-manager';
import { AiApiKeyEntity } from '../entity/apikey';
import { AiGatewayError } from '../utils/openai-error';

/** RPM 计数窗口 TTL（秒）：2 分钟，覆盖分钟窗口扫描滞后 */
export const RPM_WINDOW_TTL_SECONDS = 120;
/** RPD 计数窗口 TTL（秒）：25 小时，覆盖上海日界扫描滞后 */
export const RPD_WINDOW_TTL_SECONDS = 90000;
/** 并发计数 TTL（秒）：兜底过期，防止 INCR 后进程崩溃导致计数泄漏 */
export const CONCURRENCY_TTL_SECONDS = 300;
/** 单 Key 并发上限默认值（可用环境变量 AI_MAX_CONCURRENCY_PER_KEY 覆盖） */
export const DEFAULT_MAX_CONCURRENCY = 100;
/** 上海时区固定偏移（毫秒）：Asia/Shanghai = UTC+8，无夏令时 */
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

/** 两位补零 */
function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * 取某个时刻在 Asia/Shanghai 时区下的计数戳
 * - minute：`yyyyMMddHHmm`（RPM 窗口）
 * - day：`yyyyMMdd`（RPD 日界，按上海零点切分）
 *
 * 实现用「epoch + 8h 再取 UTC 分量」，即上海墙钟时间（上海无夏令时，恒 UTC+8）。
 */
export function shanghaiStamp(date: Date = new Date()): {
  minute: string;
  day: string;
} {
  const t = new Date(date.getTime() + SHANGHAI_OFFSET_MS);
  const yyyy = t.getUTCFullYear();
  const mm = pad2(t.getUTCMonth() + 1);
  const dd = pad2(t.getUTCDate());
  const hh = pad2(t.getUTCHours());
  const mi = pad2(t.getUTCMinutes());
  return {
    minute: `${yyyy}${mm}${dd}${hh}${mi}`,
    day: `${yyyy}${mm}${dd}`,
  };
}

/**
 * AI 限流与并发服务（AC-2 / AC-6）
 *
 * 一条请求在调上游前先过这里，避免浪费上游额度：
 * - RPM：Redis 分钟窗口计数，超过 `apiKey.rpm` → 429 AI_RATE_LIMITED
 * - RPD：Redis 日窗口计数（按 Asia/Shanghai 日界），超过 `apiKey.rpd` → 429 AI_RATE_LIMITED
 * - token 配额：`usedTokens + 本次估算 > tokenQuota` → 403 AI_NO_PERMISSION
 * - 并发：`acquire/release` 对 `ai:cc:{keyId}` INCR/DECR，超上限 → 429
 *
 * 计数优先用底层 ioredis 客户端做原子 INCR（生产 `cache-manager-ioredis-yet`）；
 * store 未暴露 client 时（如单测内存缓存）退化为 get/set 计数，语义一致仅弱原子性。
 */
@Provide()
export class AiRateLimitService {
  @InjectClient(CachingFactory, 'default')
  midwayCache: MidwayCache;

  /** 单 Key 并发上限：环境变量可覆盖，缺省 DEFAULT_MAX_CONCURRENCY */
  private get maxConcurrency(): number {
    const v = Number(process.env.AI_MAX_CONCURRENCY_PER_KEY);
    return Number.isFinite(v) && v > 0 ? v : DEFAULT_MAX_CONCURRENCY;
  }

  /** RPM 分钟窗口 key（含 keyId 与上海分钟戳） */
  private rpmKey(keyId: number, minute: string): string {
    return `ai:rl:m:${keyId}:${minute}`;
  }

  /** RPD 日窗口 key（含 keyId 与上海日戳） */
  private rpdKey(keyId: number, day: string): string {
    return `ai:rl:d:${keyId}:${day}`;
  }

  /** 并发计数 key */
  private ccKey(keyId: number): string {
    return `ai:cc:${keyId}`;
  }

  /**
   * 取底层 ioredis 客户端（可用于原子 INCR/DECR）
   * 非 Redis store 或未暴露 client 时返回 null，调用方走 get/set 退化路径。
   */
  private getRedisClient(): any | null {
    const store: any = (this.midwayCache as any)?.store;
    const client = store?.client;
    if (
      client &&
      typeof client.incr === 'function' &&
      typeof client.decr === 'function'
    ) {
      return client;
    }
    return null;
  }

  /**
   * 原子自增计数并确保有 TTL
   * @returns 自增后的当前计数
   */
  private async incr(key: string, ttlSeconds: number): Promise<number> {
    const client = this.getRedisClient();
    if (client) {
      const val = Number(await client.incr(key));
      if (val === 1) {
        // 首次创建即设过期，形成固定窗口
        await client.expire(key, ttlSeconds);
      } else {
        // 兜底：key 存在但无 TTL（异常场景）时补设，防永久累积
        const ttl = Number(await client.ttl(key));
        if (ttl < 0) {
          await client.expire(key, ttlSeconds);
        }
      }
      return val;
    }
    // 退化路径：非原子 get/set（单测或非 Redis store）
    const cur = Number(await this.midwayCache.get<number>(key)) || 0;
    const next = cur + 1;
    await this.midwayCache.set(key, next, ttlSeconds * 1000);
    return next;
  }

  /** 计数自减（并发释放），减到 0 即删 key，避免负数与泄漏 */
  private async decr(key: string): Promise<void> {
    const client = this.getRedisClient();
    if (client) {
      const val = Number(await client.decr(key));
      if (val <= 0) {
        await client.del(key);
      }
      return;
    }
    const cur = Number(await this.midwayCache.get<number>(key)) || 0;
    if (cur <= 1) {
      await this.midwayCache.del(key);
    } else {
      await this.midwayCache.set(key, cur - 1);
    }
  }

  /**
   * 限流与配额校验（调上游前调用）
   *
   * 顺序：token 配额(403) → RPM(429) → RPD(429)。
   * @param ak 已鉴权通过的平台 Key
   * @param estimatedTokens 本次请求预估 token（无上游 usage 时的估算值）
   */
  async check(ak: AiApiKeyEntity, estimatedTokens = 0): Promise<void> {
    if (!ak || !ak.id) {
      // 无 Key 主键无法计数（理论上上游鉴权已拦截），直接放行
      return;
    }
    const keyId = Number(ak.id);

    // 1) token 总配额（null/0 表示不限）
    const quota = ak.tokenQuota == null ? 0 : Number(ak.tokenQuota);
    if (quota > 0) {
      const used = Number(ak.usedTokens) || 0;
      const est = Number(estimatedTokens) || 0;
      if (used + est > quota) {
        throw AiGatewayError.noPermission(
          `已超出 token 总配额（已用 ${used}，本次约 ${est}，上限 ${quota}）`
        );
      }
    }

    const stamp = shanghaiStamp();

    // 2) RPM 每分钟请求上限（0 表示不限）
    const rpm = Number(ak.rpm) || 0;
    if (rpm > 0) {
      const count = await this.incr(
        this.rpmKey(keyId, stamp.minute),
        RPM_WINDOW_TTL_SECONDS
      );
      if (count > rpm) {
        throw AiGatewayError.rateLimited(
          `超出每分钟请求上限（${rpm} RPM），请稍后重试`
        );
      }
    }

    // 3) RPD 每日请求上限（0 表示不限，按上海日界）
    const rpd = Number(ak.rpd) || 0;
    if (rpd > 0) {
      const count = await this.incr(
        this.rpdKey(keyId, stamp.day),
        RPD_WINDOW_TTL_SECONDS
      );
      if (count > rpd) {
        throw AiGatewayError.rateLimited(
          `超出每日请求上限（${rpd} RPD），请明天再试`
        );
      }
    }
  }

  /**
   * 获取并发槽（调上游前调用）；超单 Key 并发上限抛 429 并立即回滚计数。
   * 必须与 release 成对使用（网关在 finally 中释放）。
   */
  async acquire(keyId: number): Promise<void> {
    const id = Number(keyId);
    if (!id) {
      return;
    }
    const key = this.ccKey(id);
    const cur = await this.incr(key, CONCURRENCY_TTL_SECONDS);
    if (cur > this.maxConcurrency) {
      // 超限不占用槽位，立即回滚，避免计数虚高
      await this.decr(key);
      throw AiGatewayError.rateLimited(
        `并发请求超限（上限 ${this.maxConcurrency}），请稍后重试`
      );
    }
  }

  /** 释放并发槽（调上游完成后 in finally 调用） */
  async release(keyId: number): Promise<void> {
    const id = Number(keyId);
    if (!id) {
      return;
    }
    await this.decr(this.ccKey(id));
  }
}
