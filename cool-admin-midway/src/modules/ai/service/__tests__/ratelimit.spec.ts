import { AiRateLimitService, shanghaiStamp } from '../ratelimit';

/** 内存版缓存，替代 MidwayCache（get/set/del，忽略 TTL） */
class FakeCache {
  store = new Map<string, any>();
  async get<T>(key: string): Promise<T | undefined> {
    return this.store.get(key);
  }
  async set(key: string, value: any): Promise<void> {
    this.store.set(key, value);
  }
  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

/** 造一个平台 Key（只用到限流相关字段） */
function ak(extra: any = {}): any {
  return { id: 7, rpm: 0, rpd: 0, tokenQuota: null, usedTokens: 0, ...extra };
}

describe('ratelimit 上海日界戳', () => {
  it('上海 23:59 仍算当日，00:00 切到次日（UTC+8）', () => {
    // UTC 2026-01-01T15:59:00Z == 上海 2026-01-01 23:59
    const before = shanghaiStamp(new Date('2026-01-01T15:59:00Z'));
    expect(before.day).toBe('20260101');
    expect(before.minute).toBe('202601012359');
    // UTC 2026-01-01T16:00:00Z == 上海 2026-01-02 00:00
    const after = shanghaiStamp(new Date('2026-01-01T16:00:00Z'));
    expect(after.day).toBe('20260102');
    expect(after.minute).toBe('202601020000');
  });
});

describe('ratelimit 配额/限流/并发', () => {
  let svc: AiRateLimitService;
  let cache: FakeCache;

  beforeEach(() => {
    svc = new AiRateLimitService();
    cache = new FakeCache();
    (svc as any).midwayCache = cache;
    delete process.env.AI_MAX_CONCURRENCY_PER_KEY;
  });

  afterEach(() => {
    delete process.env.AI_MAX_CONCURRENCY_PER_KEY;
  });

  it('token 配额：usedTokens+本次 > 配额 → 403 AI_NO_PERMISSION', async () => {
    await expect(
      svc.check(ak({ tokenQuota: 100, usedTokens: 90 }), 20)
    ).rejects.toMatchObject({ code: 'AI_NO_PERMISSION', httpStatus: 403 });
  });

  it('token 配额：恰好到达配额放行（不误拦）', async () => {
    await expect(
      svc.check(ak({ tokenQuota: 100, usedTokens: 80 }), 20)
    ).resolves.toBeUndefined();
  });

  it('RPM：超过每分钟上限 → 429 AI_RATE_LIMITED，且计数累积', async () => {
    const k = ak({ rpm: 1 });
    await expect(svc.check(k, 1)).resolves.toBeUndefined(); // 第 1 次通过
    await expect(svc.check(k, 1)).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
      httpStatus: 429,
    }); // 第 2 次超限
    const key = [...cache.store.keys()].find(x => x.startsWith('ai:rl:m:'));
    expect(cache.store.get(key!)).toBe(2);
  });

  it('RPD：超过每日上限 → 429 AI_RATE_LIMITED', async () => {
    const k = ak({ rpd: 1 });
    await expect(svc.check(k, 1)).resolves.toBeUndefined();
    await expect(svc.check(k, 1)).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
    });
    const key = [...cache.store.keys()].find(x => x.startsWith('ai:rl:d:'));
    expect(cache.store.get(key!)).toBe(2);
  });

  it('RPM=rpd=0 表示不限，连续调用不拦', async () => {
    const k = ak({ rpm: 0, rpd: 0 });
    for (let i = 0; i < 5; i++) {
      await expect(svc.check(k, 1)).resolves.toBeUndefined();
    }
  });

  it('并发：超单 Key 上限抛 429 并立即回滚，释放后可再次获取', async () => {
    process.env.AI_MAX_CONCURRENCY_PER_KEY = '2';
    await svc.acquire(7);
    await svc.acquire(7);
    // 第 3 个超限
    await expect(svc.acquire(7)).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
    });
    // 超限那次已回滚，计数仍为 2
    expect(cache.store.get('ai:cc:7')).toBe(2);
    // 释放两个 → key 删除
    await svc.release(7);
    await svc.release(7);
    expect(cache.store.has('ai:cc:7')).toBe(false);
    // 释放后可再次获取
    await expect(svc.acquire(7)).resolves.toBeUndefined();
  });
});
