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
const { t, locale } = useI18n();
const { channelUrl } = useCmsUrl();
const localePath = useLocalePath();
const slug = computed(() => String(route.params.slug || ''));
const siteQuery = computed(() => ({
  site: route.query.site ? String(route.query.site) : undefined,
  lang: locale.value,
}));

const { data, error } = await useAsyncData(
  `article:${siteQuery.value.site || ''}:${locale.value}:${slug.value}`,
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
    statusMessage: statusCode === 404 ? t('article.notFound') : t('article.loadFailed'),
    fatal: true,
  });
}

const site = computed(() => data.value?.site ?? null);
const article = computed(() => data.value?.article ?? null);

// 写回该文章实际存在的语言版本，供 layout 生成正确的 hreflang（缺译不互相指向）
const pageTranslations = useState<Array<{ lang: string; slug: string }>>(
  'pageTranslations',
  () => []
);
pageTranslations.value =
  ((data.value?.article as any)?.translations as Array<{ lang: string; slug: string }>) || [];
// 当前语言没有译文时后端会回落到默认语言，页面必须显式告诉读者，避免"看起来是英文站却在读中文"
const isFallback = computed(() => !!(data.value?.article as any)?._fallback);
const translationLinks = computed(() =>
  (pageTranslations.value || [])
    .filter(item => item.lang !== locale.value)
    .map(item => ({
      ...item,
      label: item.lang,
      href: `/${item.lang}/article/${item.slug}`
    }))
);

const channel = computed(() => data.value?.channel ?? null);
const breadcrumb = computed(() => data.value?.breadcrumb ?? []);

const crumbs = computed(() => [
  { label: t('breadcrumb.home'), href: localePath('/') },
  ...breadcrumb.value.map((item) => ({
    label: item.name || item.code,
    href: channelUrl(item),
  })),
  { label: article.value?.title || t('article.fallback'), href: undefined },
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
      t('article.fallback')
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
        <h1>{{ article.title || t('common.untitledArticle') }}</h1>
        <p v-if="article.subtitle" class="article-subtitle">{{ article.subtitle }}</p>
        <KickerMeta :author="article.author" :date="article.publishedAt" />
      </header>

      <div v-if="isFallback" class="lang-fallback">
        <span>{{ t('article.langFallback') }}</span>
        <template v-if="translationLinks.length">
          <span class="lang-fallback-hint">{{ t('article.otherVersions') }}</span>
          <NuxtLink
            v-for="item in translationLinks"
            :key="item.lang"
            :to="item.href"
            class="lang-fallback-link"
          >
            {{ item.label }}
          </NuxtLink>
        </template>
      </div>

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
        <p>{{ article.summary || t('article.unsupportedShort') }}</p>
        <p class="meta">
          {{ t('article.unsupported', { format: article.contentFormat }) }}
        </p>
      </div>

      <div v-if="tags.length" class="article-tags">
        <span v-for="tag in tags" :key="tag" class="tag">{{ tag }}</span>
        <span v-if="extraTags" class="tag">+{{ extraTags }}</span>
      </div>

      <div v-if="channel" class="article-back">
        <NuxtLink :to="channelUrl(channel)">
          {{ t('article.backToChannel', { name: channel.name || channel.code }) }}
        </NuxtLink>
      </div>
    </article>
  </div>
</template>

<style scoped>
.lang-fallback {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin: 16px 0;
	padding: 10px 14px;
	border-left: 3px solid #f0a020;
	background: rgba(240, 160, 32, 0.08);
	font-size: 13px;
	color: #8a5a00;
}

.lang-fallback-hint {
	opacity: 0.8;
}

.lang-fallback-link {
	margin-right: 8px;
	color: #1f6feb;
	text-decoration: underline;
}
</style>
