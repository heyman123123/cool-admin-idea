<script setup lang="ts">
import type { Article } from '~/types';

defineProps<{
  items: Article[];
  channelNames?: Record<string, string>;
}>();
</script>

<template>
  <div class="brief-list">
    <div class="brief-list__head">编辑推荐</div>
    <ol>
      <li v-for="item in items" :key="item.id">
        <NuxtLink :to="item.slug ? `/article/${item.slug}` : '#'">
          {{ item.title || '未命名文章' }}
        </NuxtLink>
      </li>
    </ol>
  </div>
</template>
