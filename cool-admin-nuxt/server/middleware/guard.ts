import { bumpStat, bumpTotal } from '../utils/cache';
import { consume, recordNotFound } from '../utils/rate-limit';
import { resolveLang, resolveSite } from '../utils/site';

const SLUG_RE = /^[a-z0-9-]{1,120}$/;
const SKIP_PREFIX = ['/api/', '/_nuxt', '/__nuxt', '/_ipx'];

/**
 * 页面请求防线：URL 归一 → 站点解析 → IP+站点限流/封禁 → slug 预校验。
 * 只作用于页面路由，内部 /api 调用不重复计数。
 */
export default defineEventHandler(async (event) => {
  const rawUrl = event.path || '/';
  const queryIndex = rawUrl.indexOf('?');
  const pathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);
  const search = queryIndex === -1 ? '' : rawUrl.slice(queryIndex);

  if (SKIP_PREFIX.some((prefix) => pathname.startsWith(prefix))) return;
  if (pathname === '/favicon.ico' || pathname === '/og-default.svg') return;
  const method = (event.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return;

  // URL 归一：大小写、重复斜杠、尾斜杠统一为 301，减少缓存碎片
  let normalized = pathname.replace(/\/{2,}/g, '/').toLowerCase();
  if (normalized.length > 1) normalized = normalized.replace(/\/+$/, '');
  if (normalized !== pathname) {
    return sendRedirect(event, `${normalized}${search}`, 301);
  }

  bumpTotal();
  const site = await resolveSite(event);
  resolveLang(event, site);
  const ip =
    getRequestIP(event, { xForwardedFor: true }) || 'unknown';
  const key = `${ip}:${site.code}`;

  event.node.res.on('finish', () => {
    if (event.node.res.statusCode === 404) {
      recordNotFound(key);
      bumpStat('notFound');
    }
  });

  const decision = consume(key);
  if (!decision.allowed) {
    bumpStat(decision.banned ? 'banned' : 'tooMany');
    setHeader(event, 'Retry-After', decision.retryAfter);
    throw createError({
      statusCode: 429,
      statusMessage: '访问过于频繁，请稍后再试',
      data: { retryAfter: decision.retryAfter },
    });
  }

  // slug 预校验：非法直接 404，不进入后端
  const slugMatch = /^\/article\/([^/]+)$/.exec(pathname);
  if (slugMatch) {
    const slug = decodeURIComponent(slugMatch[1]).toLowerCase();
    if (!SLUG_RE.test(slug)) {
      throw createError({ statusCode: 404, statusMessage: '文章不存在' });
    }
  }
});
