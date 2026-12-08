<script setup lang="ts">
import type { ArticleDetail, Channel, Site } from '~/types';

interface DetailData {
  site: Site;
  lang: string;
  channels: Channel[];
  article: ArticleDetail;
  channel: Channel | null;
  breadcrumb: Channel[];
}

const route = useRoute();
const requestFetch = useRequestFetch();
const slug = computed(() => String(route.params.slug || ''));
const siteQuery = computed(() => ({
  site: route.query.site ? String(route.query.site) : undefined,
  lang: route.query.lang ? String(route.query.lang) : undefined,
}));

const { data, error } = await useAsyncData(
  `article:${siteQuery.value.site || ''}:${siteQuery.value.lang || ''}:${slug.value}`,
  () =>
    requestFetch<DetailData>('/api/article', {
      query: {
        slug: slug.value,
        site: siteQuery.value.site,
        lang: siteQuery.value.lang,
      },
    }),
  { watch: [siteQuery], default: () => null }
);

if (error.value || !data.value) {
  const statusCode = (error.value as any)?.statusCode === 404 ? 404 : 500;
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? '文章不存在' : '文章加载失败',
    fatal: true,
  });
}

const site = computed(() => data.value?.site ?? null);
const article = computed(() => data.value?.article ?? null);
const channel = computed(() => data.value?.channel ?? null);
const breadcrumb = computed(() => data.value?.breadcrumb ?? []);

const crumbs = computed(() => [
  { label: '首页', href: '/' },
  ...breadcrumb.value.map((item) => ({
    label: item.name || item.code,
    href: channelHref(item),
  })),
  { label: article.value?.title || '文章', href: undefined },
]);

const isHtml = computed(
  () =>
    !article.value?.contentFormat ||
    String(article.value.contentFormat).toUpperCase() === 'HTML'
);
const tags = computed(() => (article.value?.tags || []).slice(0, 3));
const extraTags = computed(() =>
  Math.max(0, (article.value?.tags?.length || 0) - tags.value.length)
);

const articleSeo = computed<Record<string, any>>(() => article.value?.seo || {});
const channelSeo = computed<Record<string, any>>(() => channel.value?.seo || {});
const siteSeo = computed<Record<string, any>>(() => site.value?.seo || {});
const canonicalUrl = useRequestURL().href;

const seoTitle = computed(() =>
  String(
    articleSeo.value.title ||
      article.value?.title ||
      channel.value?.name ||
      site.value?.name ||
      '文章'
  )
);
const seoDescription = computed(() =>
  String(
    articleSeo.value.description ||
      article.value?.summary ||
      channelSeo.value.description ||
      siteSeo.value.description ||
      ''
  )
);
const seoImage = computed(() =>
  String(
    articleSeo.value.image ||
      article.value?.cover ||
      siteSeo.value.image ||
      site.value?.logo ||
      '/og-default.svg'
  )
);

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogImage: seoImage,
  ogType: 'article',
  ogUrl: canonicalUrl,
  articlePublishedTime: () =>
    article.value?.publishedAt ? String(article.value.publishedAt) : undefined,
});
</script>

<template>
  <div class="container-shell">
    <SiteBreadcrumb :items="crumbs" />

    <article v-if="article">
      <header class="article-head">
        <span v-if="channel" class="kicker">{{ channel.name || channel.code }}</span>
        <h1>{{ article.title || '未命名文章' }}</h1>
        <p v-if="article.subtitle" class="article-subtitle">{{ article.subtitle }}</p>
        <KickerMeta :author="article.author" :date="article.publishedAt" />
      </header>

      <div v-if="article.cover" class="article-cover">
        <CoverImage
          :src="article.cover"
          :alt="article.title || ''"
          ratio="16x9"
          :seed="article.id"
          :label="channel?.name || ''"
          eager
        />
      </div>

      <div v-if="isHtml" class="prose-article" v-html="article.content || ''" />
      <div v-else class="prose-article">
        <p>{{ article.summary || '该内容格式暂不支持展示。' }}</p>
        <p class="meta">内容格式暂不支持展示（{{ article.contentFormat }}）。</p>
      </div>

      <div v-if="tags.length" class="article-tags">
        <span v-for="tag in tags" :key="tag" class="tag">{{ tag }}</span>
        <span v-if="extraTags" class="tag">+{{ extraTags }}</span>
      </div>

      <div v-if="channel" class="article-back">
        <NuxtLink :to="channelHref(channel)">← 返回栏目「{{ channel.name || channel.code }}」</NuxtLink>
      </div>
    </article>
  </div>
</template>
