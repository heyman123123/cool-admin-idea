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
useHead({
  htmlAttrs: localeHead.value.htmlAttrs,
  link: localeHead.value.link,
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
