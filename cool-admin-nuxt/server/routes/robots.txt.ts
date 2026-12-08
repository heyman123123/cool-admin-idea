export default defineEventHandler((event) => {
  const origin = getRequestURL(event).origin;
  setHeader(event, 'content-type', 'text/plain; charset=utf-8');
  setHeader(event, 'cache-control', 'public, max-age=300');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /account',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /api/',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
});
