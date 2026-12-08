/**
 * Nitro 层进程内缓存 + 防刷可观测计数。
 * 单实例部署下作为后端 Redis 缓存之前的第二道缓存，减少回源。
 */
interface CacheEntry {
  value: any;
  expires: number;
}

const store = new Map<string, CacheEntry>();

export interface GuardStats {
  total: number;
  cacheHit: number;
  negativeHit: number;
  backendCalls: number;
  notFound: number;
  tooMany: number;
  banned: number;
  startedAt: string;
}

const stats: GuardStats = {
  total: 0,
  cacheHit: 0,
  negativeHit: 0,
  backendCalls: 0,
  notFound: 0,
  tooMany: 0,
  banned: 0,
  startedAt: new Date().toISOString(),
};

export function cacheGet<T = any>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function cacheSet(key: string, value: any, ttlMs: number): void {
  if (store.size > 5000) {
    const now = Date.now();
    for (const [k, v] of store) {
      if (v.expires <= now) store.delete(k);
    }
    if (store.size > 5000) store.clear();
  }
  store.set(key, { value, expires: Date.now() + ttlMs });
}

export function cacheDelete(key: string): void {
  store.delete(key);
}

export function bumpStat(key: 'cacheHit' | 'negativeHit' | 'backendCalls' | 'notFound' | 'tooMany' | 'banned', amount = 1): void {
  stats[key] += amount;
}

export function bumpTotal(): void {
  stats.total += 1;
}

export function getGuardStats(): GuardStats {
  const hitRate =
    stats.total > 0
      ? Number(((stats.cacheHit + stats.negativeHit) / stats.total).toFixed(4))
      : 0;
  return { ...stats, hitRate } as GuardStats & { hitRate: number };
}
