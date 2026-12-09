<script setup lang="ts">
import type { Article } from '~/types';

defineProps<{
  items: Article[];
  channelNames?: Record<string, string>;
}>();
const { t } = useI18n();
const { articleUrl } = useCmsUrl();
</script>

<template>
  <div class="brief-list">
    <div class="brief-list__head">{{ t('home.editorsPick') }}</div>
    <ol>
      <li v-for="item in items" :key="item.id">
        <NuxtLink :to="articleUrl(item.slug)">
          {{ item.title || t('common.untitledArticle') }}
        </NuxtLink>
      </li>
    </ol>
  </div>
</template>
