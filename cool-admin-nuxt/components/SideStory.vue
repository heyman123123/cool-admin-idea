<script setup lang="ts">
import type { Article } from '~/types';

const props = defineProps<{
  article: Article;
  channelName?: string | null;
}>();

const { t } = useI18n();
const { articleUrl } = useCmsUrl();
const href = computed(() => articleUrl(props.article.slug));
const title = computed(() => props.article.title || t('common.untitledArticle'));
</script>

<template>
  <NuxtLink :to="href" class="side-item">
    <CoverImage
      :src="article.cover"
      :alt="''"
      ratio="16x10"
      :seed="article.id"
      :label="channelName || title"
    />
    <div>
      <span v-if="channelName" class="kicker">{{ channelName }}</span>
      <h3>{{ title }}</h3>
      <p v-if="article.summary" class="dek">{{ article.summary }}</p>
      <span class="meta">{{ (article.publishedAt || '').slice(0, 10) }}</span>
    </div>
  </NuxtLink>
</template>
