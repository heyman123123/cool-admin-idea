import type { Channel, Site } from '~/types';

interface ShellData {
  site: Site;
  lang: string;
  channels: Channel[];
}

/** 页头/页脚共享的站点与栏目数据；把 ?site/?lang 透传给 Nitro，首屏多站点解析才一致。 */
export function useSiteShell() {
  const route = useRoute();
  const { locale } = useI18n();
  const requestFetch = useRequestFetch();
  // 语言取自 i18n 当前 locale（URL 前缀解析而来），必须显式传给 Nitro，
  // 因为页面内部的 /api/* 请求路径里没有 /en 这类前缀。
  const siteQuery = computed(() => ({
    site: route.query.site ? String(route.query.site) : undefined,
    lang: locale.value,
  }));
  const key = computed(
    () => `site-shell:${siteQuery.value.site || ''}:${locale.value}`
  );
  return useAsyncData(
    key.value,
    () => requestFetch<ShellData>('/api/site', { query: siteQuery.value }),
    { watch: [siteQuery], default: () => null }
  );
}
