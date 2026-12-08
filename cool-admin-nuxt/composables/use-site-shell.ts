import type { Channel, Site } from '~/types';

interface ShellData {
  site: Site;
  lang: string;
  channels: Channel[];
}

/** 页头/页脚共享的站点与栏目数据；把 ?site/?lang 透传给 Nitro，首屏多站点解析才一致。 */
export function useSiteShell() {
  const route = useRoute();
  const requestFetch = useRequestFetch();
  const siteQuery = computed(() => ({
    site: route.query.site ? String(route.query.site) : undefined,
    lang: route.query.lang ? String(route.query.lang) : undefined,
  }));
  const key = computed(
    () => `site-shell:${siteQuery.value.site || ''}:${siteQuery.value.lang || ''}`
  );
  return useAsyncData(
    key.value,
    () => requestFetch<ShellData>('/api/site', { query: siteQuery.value }),
    { watch: [siteQuery], default: () => null }
  );
}
