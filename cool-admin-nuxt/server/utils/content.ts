import { backendRequest } from './backend';
import { bumpStat, cacheGet, cacheSet } from './cache';
import type { SiteInfo } from './site';

export interface ArticleListItem {
  id: number;
  channelId: number;
  cover?: string | null;
  author?: string | null;
  isTop?: number;
  isRecommend?: number;
  publishedAt?: string | null;
  title: string | null;
  summary: string | null;
  slug: string | null;
  seo?: Record<string, any>;
}

export interface ArticleDetail extends ArticleListItem {
  channelCode?: string | null;
  subtitle?: string | null;
  content?: string | null;
  contentFormat?: string | null;
  tags?: string[];
  source?: string | null;
}

export interface Pagination {
  page: number;
  size: number;
  total: number;
  pages: number;
}

export interface ArticleListResult {
  list: ArticleListItem[];
  pagination: Pagination;
}

const LIST_TTL_MS = 30_000;
const DETAIL_TTL_MS = 60_000;
const NEGATIVE_TTL_MS = 45_000;

export function normalizeSlug(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
}

const CODE_RE_SLUG = /^[a-z0-9-]{1,120}$/;

export function isValidSlug(slug: string): boolean {
  return CODE_RE_SLUG.test(slug);
}

export async function fetchArticleList(
  event: any,
  site: SiteInfo,
  lang: string,
  options: { page?: number; size?: number; channelCode?: string } = {}
): Promise<ArticleListResult> {
  const page = Math.max(1, Math.floor(Number(options.page) || 1));
  const size = Math.min(50, Math.max(1, Math.floor(Number(options.size) || 10)));
  const channelCode = options.channelCode || '';
  const cacheKey = `list:${site.id}:${lang}:${channelCode}:${page}:${size}`;
  const cached = cacheGet<ArticleListResult>(cacheKey);
  if (cached) {
    bumpStat('cacheHit');
    return cached;
  }
  bumpStat('backendCalls');
  const result = await backendRequest<ArticleListResult>(event, '/open/cms/article', {
    query: {
      code: site.code,
      lang,
      channelCode: channelCode || undefined,
      page,
      size,
    },
  });
  if (!result.ok || !result.data) {
    if (result.status === 502 || result.status === 503) {
      throw createError({ statusCode: 503, statusMessage: '内容服务暂不可用' });
    }
    throw createError({ statusCode: 500, statusMessage: '内容加载失败' });
  }
  const data = result.data;
  const total = Number(data.pagination?.total || 0);
  const value: ArticleListResult = {
    list: Array.isArray(data.list) ? data.list : [],
    pagination: {
      page,
      size,
      total,
      pages: Math.max(1, Math.ceil(total / size)),
    },
  };
  cacheSet(cacheKey, value, LIST_TTL_MS);
  return value;
}

export async function fetchArticleDetail(
  event: any,
  site: SiteInfo,
  lang: string,
  slug: string
): Promise<ArticleDetail> {
  const normalized = normalizeSlug(slug);
  // 入参预校验：非法 slug 直接 404，不进入任何后端查询
  if (!isValidSlug(normalized)) {
    bumpStat('notFound');
    throw createError({ statusCode: 404, statusMessage: '文章不存在' });
  }
  const cacheKey = `article:${site.id}:${lang}:${normalized}`;
  const cached = cacheGet<ArticleDetail | { notFound: true }>(cacheKey);
  if (cached) {
    if ((cached as any).notFound) {
      bumpStat('negativeHit');
      throw createError({ statusCode: 404, statusMessage: '文章不存在' });
    }
    bumpStat('cacheHit');
    return cached as ArticleDetail;
  }
  bumpStat('backendCalls');
  const result = await backendRequest<ArticleDetail>(event, '/open/cms/article/detail', {
    query: { code: site.code, lang, slug: normalized },
  });
  if (!result.ok || !result.data) {
    if (result.status === 502 || result.status === 503) {
      throw createError({ statusCode: 503, statusMessage: '内容服务暂不可用' });
    }
    cacheSet(cacheKey, { notFound: true }, NEGATIVE_TTL_MS);
    bumpStat('notFound');
    throw createError({ statusCode: 404, statusMessage: '文章不存在' });
  }
  const detail = result.data;
  if (!detail.title && !detail.slug) {
    cacheSet(cacheKey, { notFound: true }, NEGATIVE_TTL_MS);
    bumpStat('notFound');
    throw createError({ statusCode: 404, statusMessage: '文章不存在' });
  }
  cacheSet(cacheKey, detail, DETAIL_TTL_MS);
  return detail;
}
