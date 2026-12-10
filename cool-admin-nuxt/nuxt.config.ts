// Nuxt3 全站 SSR 配置：前台内容站，端口 3000，node-server 部署
export default defineNuxtConfig({
  ssr: true,
  devtools: { enabled: false },
  compatibilityDate: '2025-07-15',
  css: ['~/assets/css/tokens.css', '~/assets/css/main.css'],
  modules: ['@nuxtjs/i18n'],
  nitro: {
    preset: 'node-server',
  },
  // 前台多语言：默认语言不带前缀（/），其余语言走前缀（/en、/ja），SEO 友好。
  // 站点实际启用的语言以 cms_site.langs 为准，由 layouts/default.vue 做兜底重定向。
  i18n: {
    strategy: 'prefix_except_default',
    defaultLocale: 'zh-cn',
    locales: [
      {
        code: 'zh-cn',
        language: 'zh-CN',
        name: '简体中文',
        file: 'zh-cn.json',
      },
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'ja', language: 'ja-JP', name: '日本語', file: 'ja.json' },
    ],
    langDir: 'locales',
    restructureDir: 'i18n',
    detectBrowserLanguage: false,
    // 生产环境用 NUXT_PUBLIC_SITE_URL 指定正式域名，hreflang/canonical 才是绝对地址
    baseUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    bundle: { optimizeTranslationDirective: false },
  },
  runtimeConfig: {
    // 后端地址只允许 Nitro 服务端读取，浏览器永远不直连
    apiBase: 'http://127.0.0.1:8002',
    // 域名 → 站点 code 的映射（JSON），未命中时回退 ?site= / x-site-code / 站点 cookie
    siteDomains: '{"localhost":"demo","127.0.0.1":"demo"}',
    cookieSecure: false,
    public: {
      defaultOgImage: '/og-default.svg',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
})