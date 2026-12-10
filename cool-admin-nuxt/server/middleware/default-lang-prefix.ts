/**
 * 默认语言前缀 301 到无前缀地址
 * 站点采用 prefix_except_default：/en/... 有前缀，默认语言（如 zh-cn）不带前缀。
 * 外部链接或爬虫如果带了默认语言前缀（/zh-cn/...），Nuxt 会直接 404，
 * 这里统一 301 到规范地址，保留 query 与 hash。
 */
const DEFAULT_LOCALE = 'zh-cn';

export default defineEventHandler(event => {
  const url = event.node.req.url || '';
  const [pathname, search = ''] = url.split('?');
  const prefix = `/${DEFAULT_LOCALE}`;

  if (pathname !== prefix && !pathname.startsWith(`${prefix}/`)) {
    return;
  }

  const rest = pathname.slice(prefix.length) || '/';
  const target = search ? `${rest}?${search}` : rest;
  // 只处理 GET/HEAD 的文档请求，避免把内部接口或静态资源也重定向
  const method = event.node.req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return;
  }
  event.node.res.statusCode = 301;
  event.node.res.setHeader('Location', target);
  event.node.res.end();
});