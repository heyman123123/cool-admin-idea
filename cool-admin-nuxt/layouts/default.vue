<script setup lang="ts">
import type { Channel, Member, Site } from '~/types';

const requestFetch = useRequestFetch();
const { data: shell } = await useSiteShell();

const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const siteQuery = computed(() => ({
  site: route.query.site ? String(route.query.site) : undefined,
  lang: route.query.lang ? String(route.query.lang) : undefined,
}));
const { data: me } = await useAsyncData(
  'auth-member',
  async () => {
    try {
      return await requestFetch<{ member: Member }>('/api/auth/me', {
        query: siteQuery.value,
      });
    } catch {
      return null;
    }
  },
  { default: () => null }
);

const memberState = useState<Member | null>('member', () => null);
if (me.value?.member) memberState.value = me.value.member;

const site = computed<Site | null>(() => shell.value?.site ?? null);
const channels = computed<Channel[]>(() => shell.value?.channels ?? []);

// 站点只启用部分语言时，未启用的语言前缀要落到站点默认语言，避免"英文界面 + 中文内容"。
const siteLangs = computed<string[]>(() => {
  const list = site.value?.langs || [];
  return list.length ? list : [];
});
if (siteLangs.value.length && !siteLangs.value.includes(locale.value)) {
  const fallback = siteLangs.value.includes(site.value?.defaultLang || '')
    ? (site.value?.defaultLang as string)
    : siteLangs.value[0];
  await navigateTo(localePath('/', fallback), { redirectCode: 302, replace: true });
}

// html lang / hreflang alternates，交给 i18n 统一输出，SEO 才有语言互链
const localeHead = useLocaleHead({ addSeoAttributes: true });
const requestUrl = useRequestURL();
const { defaultLocale } = useI18n();
// 当前页面实体（文章）实际存在的语言版本，由页面写入；没有则退回全站 hreflang
const pageTranslations = useState<Array<{ lang: string; slug: string }>>(
  'pageTranslations',
  () => []
);

// 离开文章页时清空，避免其他页面沿用上一篇的 hreflang
const layoutRoute = useRoute();
watch(
  () => layoutRoute.path,
  (path: string) => {
    if (!path.includes('/article/')) pageTranslations.value = [];
  }
);

// 站点启用的语言（cms_site.langs），没配就只用默认语言
const enabledLocales = computed(() => {
  const cfg = (site.value?.langs || []).filter(Boolean) as string[];
  return cfg.length ? cfg : [site.value?.defaultLang || 'zh-cn'];
});

/**
 * hreflang 输出规则：
 * 1. 只保留站点真正启用的语言（未启用的 ja 会指向 302 死链）
 * 2. 同一语言按基码去重（i18n 会同时按 code=en 与 language=en-US 输出两份）
 * 3. 文章页按该文章实际的翻译版本输出，避免 hreflang 指向 404
 */
const headLinks = computed(() => {
  const others = (localeHead.value.link as any[]).filter((l: any) => l.rel !== 'alternate');
  const tr = pageTranslations.value.filter((x: any) => enabledLocales.value.includes(x.lang));
  if (tr.length) {
    const origin = requestUrl.origin;
    // 默认语言不带前缀，站点 defaultLang 优先（i18n 的 defaultLocale 可能与站点配置大小写不同）
    const defLang = site.value?.defaultLang || defaultLocale.value;
    const prefix = (lang: string) => (lang === defLang ? '' : `/${lang}`);
    const links: any[] = tr.map((x: any) => ({
      rel: 'alternate',
      hreflang: x.lang,
      href: `${origin}${prefix(x.lang)}/article/${x.slug}`,
    }));
    const def = tr.find((x: any) => x.lang === defLang) || tr[0];
    if (def) {
      links.push({
        rel: 'alternate',
        hreflang: 'x-default',
        href: `${origin}${prefix(def.lang)}/article/${def.slug}`,
      });
    }
    return [...links, ...others];
  }
  const seen = new Set<string>();
  const alternates = (localeHead.value.link as any[]).filter((l: any) => {
    if (l.rel !== 'alternate') return false;
    const lang = String(l.hreflang || '');
    const key = lang === 'x-default' ? 'x-default' : lang.toLowerCase().split('-')[0];
    if (!key || seen.has(key)) return false;
    if (lang !== 'x-default') {
      if (!enabledLocales.value.some((c: string) => c.toLowerCase().split('-')[0] === key)) {
        return false;
      }
    }
    seen.add(key);
    return true;
  });
  return [...alternates, ...others];
});

useHead({
  htmlAttrs: localeHead.value.htmlAttrs,
  link: headLinks,
  meta: localeHead.value.meta,
});
</script>

<template>
  <div>
    <a class="skip-link" href="#main">{{ t('common.skipToContent') }}</a>
    <SiteHeader :site="site" :channels="channels" :member="memberState" />
    <main id="main">
      <slot />
    </main>
    <SiteFooter :site="site" :channels="channels" />
  </div>
</template>
