<script setup lang="ts">
import type { Article } from '~/types';

const props = withDefaults(
  defineProps<{
    article: Article;
    channelName?: string | null;
    eager?: boolean;
  }>(),
  { channelName: null, eager: false }
);

const { t } = useI18n();
const { articleUrl } = useCmsUrl();
const href = computed(() => articleUrl(props.article.slug));
const title = computed(() => props.article.title || t('common.untitledArticle'));
</script>

<template>
  <NuxtLink :to="href" class="article-card">
    <CoverImage
      :src="article.cover"
      :alt="title"
      :seed="article.id"
      :label="channelName || title"
      :eager="eager"
    />
    <h3>{{ title }}</h3>
    <p v-if="article.summary" class="dek">{{ article.summary }}</p>
    <KickerMeta
      :channel-name="channelName"
      :author="article.author"
      :date="article.publishedAt"
    />
  </NuxtLink>
</template>
