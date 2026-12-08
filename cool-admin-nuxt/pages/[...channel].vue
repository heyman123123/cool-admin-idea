<script setup lang="ts">
import type { Article, Channel, Pagination, Site } from '~/types';

interface ChannelData {
  site: Site;
  lang: string;
  channels: Channel[];
  channelNames: Record<string, string>;
  channel: Channel;
  breadcrumb: Channel[];
  siblings: Channel[];
  articles: Article[];
  pagination: Pagination;
}

const route = useRoute();
const requestFetch = useRequestFetch();

const channelPath = computed(() => {
  const value = route.params.channel;
  return Array.isArray(value) ? value.join('/') : String(value || '');
});
const page = computed(() => Math.max(1, Math.floor(Number(route.query.page) || 1)));
const siteQuery = computed(() => ({
  site: route.query.site ? String(route.query.site) : undefined,
  lang: route.query.lang ? String(route.query.lang) : undefined,
}));
const dataKey = computed(
  () =>
    `channel:${siteQuery.value.site || ''}:${siteQuery.value.lang || ''}:${channelPath.value}:${page.value}`
);

const { data, error } = await useAsyncData(
  dataKey.value,
  () =>
    requestFetch<ChannelData>('/api/channel', {
      query: {
        path: channelPath.value,
        page: page.value,
        site: siteQuery.value.site,
        lang: siteQuery.value.lang,
      },
    }),
  { watch: [channelPath, page, siteQuery], default: () => null }
);

if (error.value || !data.value) {
  const statusCode = (error.value as any)?.statusCode === 404 ? 404 : 500;
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? '栏目不存在' : '栏目加载失败',
    fatal: true,
  });
}

const site = computed(() => data.value?.site ?? null);
const channel = computed(() => data.value?.channel ?? null);
const breadcrumb = computed(() => data.value?.breadcrumb ?? []);
const siblings = computed(() => data.value?.siblings ?? []);
const children = computed(() => channel.value?.children ?? []);
const channelNames = computed(() => data.value?.channelNames ?? {});
const articles = computed(() => data.value?.articles ?? []);
const pagination = computed(
  () => data.value?.pagination ?? { page: 1, size: 10, total: 0, pages: 1 }
);

function channelName(article: Article): string | null {
  return channelNames.value[String(article.channelId)] || null;
}

const pagePath = computed(() => `/${channelPath.value}`);

const crumbs = computed(() => [
  { label: '首页', href: '/' },
  ...breadcrumb.value.map((item, index) => ({
    label: item.name || item.code,
    href: index === breadcrumb.value.length - 1 ? undefined : channelHref(item),
  })),
]);

const seo = computed<Record<string, any>>(() => channel.value?.seo || {});
const siteSeo = computed<Record<string, any>>(() => site.value?.seo || {});
const title = computed(
  () =>
    String(seo.value.title || channel.value?.name || site.value?.name || '栏目')
);

useSeoMeta({
  title,
  description: () =>
    String(seo.value.description || siteSeo.value.description || ''),
  ogTitle: title,
  ogDescription: () =>
    String(seo.value.description || siteSeo.value.description || ''),
  ogImage: () =>
    String(seo.value.image || siteSeo.value.image || site.value?.logo || '/og-default.svg'),
  ogType: 'website',
});
</script>

<template>
  <div class="container-shell">
    <SiteBreadcrumb :items="crumbs" />

    <header class="channel-head">
      <span class="kicker">栏目</span>
      <h1 tabindex="-1">{{ channel?.name || channel?.code }}</h1>
      <p v-if="seo.description" class="dek">{{ seo.description }}</p>
      <nav v-if="children.length" class="channel-subnav" aria-label="子栏目">
        <NuxtLink
          v-for="child in children"
          :key="child.id"
          :to="channelHref(child)"
        >
          {{ child.name || child.code }}
        </NuxtLink>
      </nav>
    </header>

    <div v-if="articles.length">
      <ArticleRow
        v-for="item in articles"
        :key="item.id"
        :article="item"
        :channel-name="channelName(item)"
      />
      <PaginationBar
        :page="pagination.page"
        :pages="pagination.pages"
        :path="pagePath"
        :query="{ lang: String(route.query.lang || '') }"
      />
    </div>

    <EmptyState v-else title="该栏目暂无内容" description="可以看看其他栏目。">
      <div class="chips" style="justify-content: center; border-top: 0">
        <NuxtLink
          v-for="item in siblings"
          :key="item.id"
          :to="channelHref(item)"
          class="chip"
        >
          {{ item.name || item.code }}
        </NuxtLink>
      </div>
    </EmptyState>
  </div>
</template>
