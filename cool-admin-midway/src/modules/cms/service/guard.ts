import { Provide, Scope, ScopeEnum } from '@midwayjs/core';
import { CoolCommException } from '@cool-midway/core';

interface Counter {
  requests: number[];
  notFound: number[];
  bannedUntil: number;
}

/**
 * 对外 CMS 请求防刷保护。
 *
 * 计数使用进程内窗口，Redis/网关不可用时仍能保护单实例；部署多实例时
 * 可将本服务替换为共享 Redis 实现，接口契约保持不变。
 *
 * 必须是单例：BaseService 是 Request 作用域，继承会让计数随每次请求归零。
 * 计数器只依赖入参 ctx，不注入请求上下文。
 */
@Provide()
@Scope(ScopeEnum.Singleton)
export class CmsOpenGuardService {
  private readonly counters = new Map<string, Counter>();
  private readonly negativeCache = new Map<string, number>();
  private totalRequests = 0;
  private cacheHits = 0;
  private rateLimited = 0;
  private notFoundHits = 0;

  private clientIp(ctx: any): string {
    const forwarded = ctx?.get?.('x-forwarded-for');
    return String(forwarded || ctx?.ip || ctx?.request?.ip || 'unknown')
      .split(',')[0]
      .trim();
  }

  private counter(siteId: number, ctx: any): Counter {
    const key = `${this.clientIp(ctx)}:${siteId}`;
    const current = this.counters.get(key) || {
      requests: [],
      notFound: [],
      bannedUntil: 0,
    };
    this.counters.set(key, current);
    return current;
  }

  private tooMany(ctx: any, message: string, retryAfter: number) {
    ctx?.set?.('Retry-After', String(retryAfter));
    throw new CoolCommException(message, 429);
  }

  /** 每 IP+站点 60 次/分钟，404 异常达到 20 次后封禁 10 分钟。 */
  check(siteId: number, ctx: any) {
    const now = Date.now();
    const item = this.counter(siteId, ctx);
    item.requests = item.requests.filter(value => value > now - 60 * 1000);
    item.notFound = item.notFound.filter(value => value > now - 5 * 60 * 1000);
    if (item.bannedUntil > now) {
      this.rateLimited++;
      this.tooMany(
        ctx,
        '请求过于频繁，请稍后再试',
        Math.ceil((item.bannedUntil - now) / 1000)
      );
    }
    if (item.requests.length >= 60) {
      this.rateLimited++;
      this.tooMany(ctx, '请求过于频繁，请稍后再试', 60);
    }
    item.requests.push(now);
    this.totalRequests++;
  }

  /** 记录一次 404，并在阈值达到时封禁同一 IP+站点。 */
  notFound(siteId: number, ctx: any): never {
    const now = Date.now();
    const item = this.counter(siteId, ctx);
    item.notFound = item.notFound.filter(value => value > now - 5 * 60 * 1000);
    item.notFound.push(now);
    this.notFoundHits++;
    if (item.notFound.length >= 20) item.bannedUntil = now + 10 * 60 * 1000;
    throw new CoolCommException('文章不存在或未发布', 404);
  }

  getNegative(key: string): boolean {
    const expiresAt = this.negativeCache.get(key);
    if (!expiresAt) return false;
    if (expiresAt <= Date.now()) {
      this.negativeCache.delete(key);
      return false;
    }
    this.cacheHits++;
    return true;
  }

  setNegative(key: string, ttl = 45) {
    this.negativeCache.set(key, Date.now() + ttl * 1000);
  }

  stats() {
    return {
      totalRequests: this.totalRequests,
      negativeCacheHits: this.cacheHits,
      notFoundHits: this.notFoundHits,
      rateLimited: this.rateLimited,
    };
  }
}
