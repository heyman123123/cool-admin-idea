import { cacheGet, cacheSet, bumpStat } from './cache';
import { backendRequest } from './backend';

export interface SiteInfo {
  id: number;
  code: string;
  name: string;
  domain?: string | null;
  logo?: string | null;
  defaultLang: string;
  langs: string[];
  theme?: string | null;
  seo?: Record<string, any>;
}

export interface ChannelNode {
  id: number;
  parentId: number;
  code: string;
  type: string;
  orderNum: number;
  name: string | null;
  path: string | null;
  seo?: Record<string, any>;
  children: ChannelNode[];
}

const SITE_COOKIE = 'saas_site';
const LANG_COOKIE = 'saas_lang';
const SITE_TTL_MS = 60_000;
const NEGATIVE_TTL_MS = 30_000;
const CHANNEL_TTL_MS = 60_000;

const CODE_RE = /^[a-z0-9][a-z0-9-]{0,49}$/;

function domainMap(event: any): Record<string, string> {
  try {
    const conf: any = useRuntimeConfig(event).siteDomains;
    // Nitro 会把形如 JSON 的环境变量自动反序列化成对象，
    // 因此这里既要兼容字符串，也要兼容已经解析好的对象。
    const map =
      conf && typeof conf === 'object'
        ? conf
        : JSON.parse(String(conf || '{}'));
    if (!map || typeof map !== 'object') {
      return {};
    }
    const out: Record<string, string> = {};
    for (const key of Object.keys(map)) {
      const value = map[key];
      if (typeof value === 'string' && value) {
        out[String(key).toLowerCase()] = value;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function normalizeHost(host: string): string {
  return String(host || '')
    .toLowerCase()
    .replace(/:\d+$/, '');
}

/**
 * 站点解析优先级：**绑定域名 → ?site= → x-site-code → 站点 cookie → 404**。
 *
 * 域名优先是安全要求：生产环境不允许用 query 覆盖域名绑定，否则任意人可通过
 * `?site=xxx` 串站并污染缓存/SEO。`?site=` 仅作为本地开发与预览兜底。
 */
export function resolveSiteCode(event: any): string | null {
  const host = getHeader(event, 'host') || '';
  const map = domainMap(event);
  const candidates = [String(host).toLowerCase(), normalizeHost(host)];
  for (const item of candidates) {
    const code = map[item];
    if (code && CODE_RE.test(code)) return code;
  }

  const query = getQuery(event);
  if (query.site && CODE_RE.test(String(query.site))) {
    return String(query.site);
  }
  const headerCode = getHeader(event, 'x-site-code');
  if (headerCode && CODE_RE.test(headerCode)) {
    return headerCode;
  }
  const cookieCode = getCookie(event, SITE_COOKIE);
  if (cookieCode && CODE_RE.test(cookieCode)) {
    return cookieCode;
  }
  return null;
}

/**
 * 轻量语言前缀识别：只做形态判断（如 en / zh-cn），不依赖站点已启用的语言。
 * 站点信息本身要按语言返回站名，所以在拿到 site 之前就得知道 URL 前缀。
 */
function rawPrefixLang(event: any): string {
  const pathname = String(getRequestURL(event).pathname || '/');
  const segment = (pathname.split('/')[1] || '').toLowerCase();
  return /^[a-z]{2}(-[a-z]{2,4})?$/.test(segment) ? segment : '';
}

export async function resolveSite(event: any): Promise<SiteInfo> {
  if (event.context.__site) return event.context.__site as SiteInfo;
  const code = resolveSiteCode(event);
  if (!code) {
    throw createError({
      statusCode: 404,
      statusMessage: tServer(event, 'site.notFound', '站点不存在或已停用'),
      data: { scope: 'site' },
    });
  }
  // 内部 /api/* 请求路径不含语言前缀，语言由页面显式放在 query.lang 里
  const queryLang = String(getQuery(event).lang || '').toLowerCase();
  const prefixLang =
    rawPrefixLang(event) ||
    (/^[a-z]{2}(-[a-z]{2,4})?$/.test(queryLang) ? queryLang : '');
  const cacheKey = `site:${code}:${prefixLang || 'default'}`;
  const cached = cacheGet<SiteInfo | { notFound: true }>(cacheKey);
  if (cached) {
    if ((cached as any).notFound) {
      throw createError({
        statusCode: 404,
        statusMessage: tServer(event, 'site.notFound', '站点不存在或已停用'),
        data: { scope: 'site' },
      });
    }
    bumpStat('cacheHit');
    event.context.__site = cached;
    return cached as SiteInfo;
  }
  bumpStat('backendCalls');
  const result = await backendRequest<SiteInfo>(event, '/open/cms/site', {
    query: prefixLang ? { code, lang: prefixLang } : { code },
  });
  if (!result.ok || !result.data) {
    if (result.status === 502 || result.status === 503) {
      throw createError({
        statusCode: 503,
        statusMessage: tServer(event, 'site.unavailable', '站点服务暂不可用'),
      });
    }
    cacheSet(cacheKey, { notFound: true }, NEGATIVE_TTL_MS);
    throw createError({
      statusCode: 404,
      statusMessage: tServer(event, 'site.notFound', '站点不存在或已停用'),
      data: { scope: 'site' },
    });
  }
  const site = result.data;
  cacheSet(cacheKey, site, SITE_TTL_MS);
  event.context.__site = site;
  const query = getQuery(event);
  if (query.site) {
    setCookie(event, SITE_COOKIE, site.code, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 3600,
    });
  }
  return site;
}

/**
 * 从 URL 前缀读取语言：`/en/xxx` → `en`，`/xxx` → 默认语言。
 * 前缀策略（prefix_except_default）下这是语言的唯一权威来源，query/cookie 只做兜底。
 */
export function pathLang(event: any, langs: string[]): string {
  const pathname = String(getRequestURL(event).pathname || '/');
  const segment = pathname.split('/')[1] || '';
  const code = segment.toLowerCase();
  return code && langs.includes(code) ? code : '';
}

export function resolveLang(event: any, site: SiteInfo): string {
  const langs = site.langs && site.langs.length ? site.langs : [site.defaultLang];
  const query = getQuery(event);
  const cookieLang = getCookie(event, LANG_COOKIE);
  let lang = site.defaultLang;
  const prefix = pathLang(event, langs);
  if (prefix) {
    lang = prefix;
    setCookie(event, LANG_COOKIE, lang, {
      path: '/',
      sameSite: 'lax',
      maxAge: 365 * 24 * 3600,
    });
  } else if (query.lang && langs.includes(String(query.lang))) {
    lang = String(query.lang);
    setCookie(event, LANG_COOKIE, lang, {
      path: '/',
      sameSite: 'lax',
      maxAge: 365 * 24 * 3600,
    });
  } else if (cookieLang && langs.includes(cookieLang)) {
    lang = cookieLang;
  }
  // 供 SSR 期间的其他 composable/中间件读取，避免重复解析
  event.context.__lang = lang;
  return lang;
}

export async function fetchChannels(
  event: any,
  site: SiteInfo,
  lang: string
): Promise<ChannelNode[]> {
  const cacheKey = `channels:${site.id}:${lang}`;
  const cached = cacheGet<ChannelNode[]>(cacheKey);
  if (cached) {
    bumpStat('cacheHit');
    return cached;
  }
  bumpStat('backendCalls');
  const result = await backendRequest<ChannelNode[]>(event, '/open/cms/channel', {
    query: { code: site.code, lang },
  });
  if (!result.ok || !Array.isArray(result.data)) {
    return [];
  }
  cacheSet(cacheKey, result.data, CHANNEL_TTL_MS);
  return result.data;
}

export function flattenChannels(nodes: ChannelNode[]): ChannelNode[] {
  const list: ChannelNode[] = [];
  const walk = (items: ChannelNode[]) => {
    for (const item of items) {
      list.push(item);
      if (item.children && item.children.length) walk(item.children);
    }
  };
  walk(nodes || []);
  return list;
}

export function normalizePath(value: string): string {
  return String(value || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
}

/** 栏目按 path（优先）或 code 定位；未命中即 404。 */
export function findChannel(
  nodes: ChannelNode[],
  rawPath: string
): ChannelNode | null {
  const wanted = normalizePath(rawPath);
  if (!wanted) return null;
  const all = flattenChannels(nodes);
  return (
    all.find((item) => normalizePath(item.path || '') === wanted) ||
    all.find((item) => normalizePath(item.code) === wanted) ||
    null
  );
}

export function channelBreadcrumb(
  nodes: ChannelNode[],
  channel: ChannelNode
): ChannelNode[] {
  const all = flattenChannels(nodes);
  const byId = new Map<number, ChannelNode>();
  all.forEach((item) => byId.set(item.id, item));
  const chain: ChannelNode[] = [];
  let current: ChannelNode | undefined = channel;
  const guard = new Set<number>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain;
}

export function channelNameMap(
  nodes: ChannelNode[]
): Record<number, string> {
  const map: Record<number, string> = {};
  flattenChannels(nodes).forEach((item) => {
    if (item.name) map[item.id] = item.name;
  });
  return map;
}

export function channelHref(channel: ChannelNode): string {
  const path = normalizePath(channel.path || channel.code);
  return `/${path}`;
}

export { SITE_COOKIE, LANG_COOKIE, CODE_RE };
