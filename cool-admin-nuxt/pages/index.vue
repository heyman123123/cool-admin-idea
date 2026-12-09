<script setup lang="ts">
import type { Article, Channel, Pagination, Site } from '~/types';

interface HomeData {
  site: Site;
  lang: string;
  channels: Channel[];
  channelNames: Record<string, string>;
  articles: Article[];
  pagination: Pagination;
}

const route = useRoute();
const requestFetch = useRequestFetch();
const { t, locale } = useI18n();
const { channelUrl, articleUrl } = useCmsUrl();
// 语言不再走 query：由 URL 前缀（/en、/ja）在服务端解析，避免两种来源打架
const siteQuery = computed(() => ({
  site: route.query.site ? String(route.query.site) : undefined,
  lang: locale.value,
}));
const dataKey = computed(() => `home:${siteQuery.value.site || ''}:${locale.value}`);
const { data, error } = await useAsyncData(
  dataKey.value,
  () => requestFetch<HomeData>('/api/home', { query: siteQuery.value }),
  { watch: [siteQuery], default: () => null }
);

if (error.value || !data.value) {
  throw createError({
    statusCode: 500,
    statusMessage: t('home.loadFailed'),
    fatal: true,
  });
}

const site = computed(() => data.value?.site ?? null);
const channels = computed(() => data.value?.channels ?? []);
const channelNames = computed(() => data.value?.channelNames ?? {});
const articles = computed(() => data.value?.articles ?? []);

const lead = computed<Article | null>(() => articles.value[0] ?? null);
const side = computed<Article[]>(() =>
  articles.value.length >= 5 ? articles.value.slice(1, 3) : articles.value.slice(1)
);
const briefs = computed<Article[]>(() =>
  articles.value.length >= 9 ? articles.value.slice(3, 6) : []
);
const latest = computed<Article[]>(() => {
  const total = articles.value.length;
  if (total >= 9) return articles.value.slice(6, 12);
  if (total >= 5) return articles.value.slice(3, Math.min(9, total));
  return [];
});

function channelName(article: Article): string | null {
  return channelNames.value[String(article.channelId)] || null;
}

const seo = computed<Record<string, any>>(() => site.value?.seo || {});
const siteName = computed(() => site.value?.name || t('common.siteFallback'));

useSeoMeta({
  title: () => String(seo.value.title || siteName.value),
  description: () => String(seo.value.description || ''),
  ogTitle: () => String(seo.value.title || siteName.value),
  ogDescription: () => String(seo.value.description || ''),
  ogImage: () => String(seo.value.image || site.value?.logo || '/og-default.svg'),
  ogType: 'website',
});
</script>

<template>
  <div class="container-shell">
    <template v-if="lead">
      <section
        class="home-hero"
        :class="{ 'home-hero--single': articles.length === 1 }"
      >
        <div class="home-hero__lead">
          <NuxtLink :to="articleUrl(lead.slug)">
            <CoverImage
              :src="lead.cover"
              :alt="lead.title || ''"
              :ratio="articles.length === 1 ? '16x9' : '4x3'"
              :seed="lead.id"
              :label="channelName(lead) || lead.title || ''"
              eager
            />
            <span v-if="channelName(lead)" class="kicker">{{ channelName(lead) }}</span>
            <h1 class="headline-display">{{ lead.title || t('common.untitledArticle') }}</h1>
            <p v-if="lead.summary" class="dek">{{ lead.summary }}</p>
            <KickerMeta :author="lead.author" :date="lead.publishedAt" />
          </NuxtLink>
        </div>

        <div v-if="side.length || briefs.length" class="home-hero__side">
          <SideStory
            v-for="item in side"
            :key="item.id"
            :article="item"
            :channel-name="channelName(item)"
          />
          <BriefList v-if="briefs.length" :items="briefs" />
        </div>
      </section>

      <section v-if="latest.length">
        <div class="section-head">
          <h2>{{ t('home.latest') }}</h2>
          <span class="meta">{{ t('home.updating') }}</span>
        </div>
        <div class="card-grid">
          <ArticleCard
            v-for="item in latest"
            :key="item.id"
            :article="item"
            :channel-name="channelName(item)"
          />
        </div>
      </section>

      <div class="chips">
        <NuxtLink
          v-for="channel in channels"
          :key="channel.id"
          :to="channelUrl(channel)"
          class="chip"
        >
          {{ channel.name || channel.code }}
        </NuxtLink>
      </div>
    </template>

    <EmptyState
      v-else
      :title="t('home.emptyTitle')"
      :description="t('home.emptyDesc')"
    >
      <div class="chips" style="justify-content: center; border-top: 0">
        <NuxtLink
          v-for="channel in channels"
          :key="channel.id"
          :to="channelUrl(channel)"
          class="chip"
        >
          {{ channel.name || channel.code }}
        </NuxtLink>
      </div>
    </EmptyState>
  </div>
</template>
