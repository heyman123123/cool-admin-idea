/**
 * IP + 站点 维度的滑动窗口限流与 404 封禁。
 * 已确认参数：60 次/分钟 → 429；5 分钟内 404 ≥ 20 次 → 封 10 分钟。
 */
const WINDOW_MS = 60_000;
const LIMIT = 60;
const NOT_FOUND_WINDOW_MS = 5 * 60_000;
const NOT_FOUND_LIMIT = 20;
const BAN_MS = 10 * 60_000;

interface Bucket {
  hits: number[];
  notFound: number[];
  bannedUntil: number;
}

const buckets = new Map<string, Bucket>();

function bucket(key: string): Bucket {
  let item = buckets.get(key);
  if (!item) {
    item = { hits: [], notFound: [], bannedUntil: 0 };
    buckets.set(key, item);
  }
  return item;
}

function purge(list: number[], now: number, windowMs: number): number[] {
  return list.filter((time) => now - time < windowMs);
}

export interface LimitDecision {
  allowed: boolean;
  retryAfter: number;
  banned: boolean;
}

/** 请求进入时调用：先判封禁，再判每分钟窗口。 */
export function consume(key: string, now = Date.now()): LimitDecision {
  const item = bucket(key);
  if (item.bannedUntil > now) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((item.bannedUntil - now) / 1000)),
      banned: true,
    };
  }
  item.notFound = purge(item.notFound, now, NOT_FOUND_WINDOW_MS);
  item.hits = purge(item.hits, now, WINDOW_MS);
  if (item.notFound.length >= NOT_FOUND_LIMIT) {
    item.bannedUntil = now + BAN_MS;
    return { allowed: false, retryAfter: Math.ceil(BAN_MS / 1000), banned: true };
  }
  if (item.hits.length >= LIMIT) {
    const oldest = item.hits[0] || now;
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)),
      banned: false,
    };
  }
  item.hits.push(now);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.bannedUntil <= now && v.hits.length === 0 && v.notFound.length === 0) {
        buckets.delete(k);
      }
    }
  }
  return { allowed: true, retryAfter: 0, banned: false };
}

/** 响应结束后记录 404，用于触发 404 封禁。 */
export function recordNotFound(key: string, now = Date.now()): void {
  const item = bucket(key);
  item.notFound = purge(item.notFound, now, NOT_FOUND_WINDOW_MS);
  item.notFound.push(now);
}

export function isBanned(key: string, now = Date.now()): number {
  const item = buckets.get(key);
  if (!item || item.bannedUntil <= now) return 0;
  return Math.max(1, Math.ceil((item.bannedUntil - now) / 1000));
}

export function resetRateLimit(): void {
  buckets.clear();
}
