<script setup lang="ts">
withDefaults(
  defineProps<{
    channelName?: string | null;
    author?: string | null;
    date?: string | null;
  }>(),
  { channelName: null, author: null, date: null }
);

const formatted = (value?: string | null) => {
  if (!value) return '';
  const text = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
};
</script>

<template>
  <span class="meta">
    <span v-if="channelName" class="kicker">{{ channelName }}</span>
    <span v-if="channelName && author"> · </span>
    <span v-if="author">{{ author }}</span>
    <span v-if="date && formatted(date)">
      <span v-if="channelName || author"> · </span>
      <time :datetime="date">{{ formatted(date) }}</time>
    </span>
  </span>
</template>
