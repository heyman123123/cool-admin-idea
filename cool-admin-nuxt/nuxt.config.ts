// Nuxt3 全站 SSR 配置：前台内容站，端口 3000，node-server 部署
export default defineNuxtConfig({
  ssr: true,
  devtools: { enabled: false },
  compatibilityDate: '2025-07-15',
  css: ['~/assets/css/tokens.css', '~/assets/css/main.css'],
  nitro: {
    preset: 'node-server',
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
