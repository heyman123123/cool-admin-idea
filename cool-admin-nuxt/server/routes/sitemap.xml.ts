import { fetchArticleList } from '../utils/content';
import {
  channelHref,
  fetchChannels,
  flattenChannels,
  resolveLang,
  resolveSite,
} from '../utils/site';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default defineEventHandler(async (event) => {
  const site = await resolveSite(event);
  const lang = resolveLang(event, site);
  const origin = getRequestURL(event).origin;
  const channels = await fetchChannels(event, site, lang);
  const urls: { loc: string; lastmod?: string }[] = [{ loc: `${origin}/` }];

  for (const channel of flattenChannels(channels)) {
    if (channel.type && channel.type !== 'list' && channel.type !== 'page') continue;
    urls.push({ loc: `${origin}${channelHref(channel)}` });
  }

  const seen = new Set<string>();
  const size = 50;
  for (let page = 1; page <= 40; page += 1) {
    const result = await fetchArticleList(event, site, lang, { page, size });
    if (!result.list.length) break;
    for (const item of result.list) {
      if (!item.slug) continue;
      const loc = `${origin}/article/${item.slug}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      urls.push({
        loc,
        lastmod: item.publishedAt ? new Date(item.publishedAt).toISOString() : undefined,
      });
    }
    if (page * size >= result.pagination.total) break;
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((item) =>
      [
        '  <url>',
        `    <loc>${escapeXml(item.loc)}</loc>`,
        item.lastmod ? `    <lastmod>${item.lastmod}</lastmod>` : '',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n')
    ),
    '</urlset>',
  ].join('\n');

  setHeader(event, 'content-type', 'application/xml; charset=utf-8');
  setHeader(event, 'cache-control', 'public, max-age=300');
  return body;
});
