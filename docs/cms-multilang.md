# CMS 多语言（前台 URL 前缀方案）

## 结论

站点级多语言不再依赖新表：`cms_site` 已有 `defaultLang` 与 `langs`（JSON 数组），前台按 URL 前缀区分语言，**默认语言不带前缀**，其余语言带前缀。

```
/            默认语言（site.defaultLang）
/en/news     英文栏目页
/en/article/hello-en
```

## 为什么不用 `cms_site_lang` 表

`cms_site.langs` 已经能表达"这个站点启用哪几种语言"，后台「站点管理」的编辑弹窗也已有这两个字段（默认语言 / 启用语言）。再建一张 `cms_site_lang` 只会引入双写和一致性问题：站点语言是配置，不是业务主数据，不需要按行查询、排序或软删。将来若要给每种语言配独立域名（`en.example.com`），再加 `cms_site_lang(domain, lang)` 扩展即可，届时是新增映射表而非替换现状。

## 实现要点

| 位置 | 行为 |
| --- | --- |
| `nuxt.config.ts` | `@nuxtjs/i18n`，`strategy: 'prefix_except_default'`，`defaultLocale: 'zh-cn'` |
| `i18n/locales/{zh-cn,en,ja}.json` | 前台全部 UI 文案，键名按 `common/nav/header/footer/home/channel/article/auth/error` 分组 |
| `layouts/default.vue` | 站点未启用的语言前缀 302 回落到站点默认语言；输出 `html lang` 与 `hreflang` |
| `composables/use-cms-url.ts` | 所有站内链接统一走 `localePath()`，否则切到 `/en` 后点链接会掉回中文 |
| `server/utils/site.ts` | `resolveLang()` 优先读 URL 前缀，`?lang=` 与 cookie 降级为兜底 |
| `server/utils/messages.ts` | 服务端错误文案按前缀输出中/英/日，前端表单可直接展示 `statusMessage` |

## 页面内部请求为什么还要带 `lang`

页面在服务端调用的是 `/api/article`、`/api/home` 这类**不带语言前缀**的内部接口，Nitro 看不到 `/en`。因此页面必须把 `useI18n().locale` 显式塞进查询参数；服务端的路径前缀解析只用于对外 URL（如直连 `/api/site` 的调试场景）。

## 部署

```bash
NUXT_API_BASE=http://127.0.0.1:8001 \
NUXT_SITE_DOMAINS='{"www.example.com":"src"}' \
NUXT_PUBLIC_SITE_URL=https://www.example.com \
PORT=3000 node .output/server/index.mjs
```

`NUXT_PUBLIC_SITE_URL` 用于生成绝对地址的 `hreflang` / canonical，不配置会退化成 `http://localhost:3000`。

## 已知限制

- 新增语言需要同时改 `nuxt.config.ts` 的 locales 列表和 `i18n/locales/*.json`，属于构建期配置；站点只能在其子集里启用。
- 文章/栏目 slug 按语言各自维护，切换语言时若目标语言没有对应 slug，会展示回退内容而不是 404。
## 站点名称与 SEO 的语言维度

`cms_site.name` / `seo` 只作为默认语言兜底。多语言站名放在 `cms_site_lang(siteId, lang, name, title, keywords, description)`，
唯一键 `(siteId, lang)`；保存时只接受站点 `langs` 里已启用的语言，其余直接丢弃，避免脏数据。

- 后台：站点列表「多语言 → 名称」抽屉，按语言分别填站名与 SEO 三件套。
- 接口：`POST /admin/cms/site/names/detail {siteId}`、`POST /admin/cms/site/names {siteId, names}`。
- 前台：`/open/cms/site?code=&lang=` 返回该语言的 `name` 与 `langSeo`，缺失时回落站点默认名称并带 `_nameFallback: true`。

`/zh-cn/...` 这类默认语言前缀由 `server/middleware/default-lang-prefix.ts` 301 到无前缀地址，保留 query。
