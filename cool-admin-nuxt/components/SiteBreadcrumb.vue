<script setup lang="ts">
defineProps<{
  items: { label: string; href?: string }[];
}>();
const { t } = useI18n();
</script>

<template>
  <nav class="breadcrumb" :aria-label="t('nav.breadcrumb')">
    <template v-for="(item, index) in items" :key="`${item.label}-${index}`">
      <span v-if="index > 0" aria-hidden="true">/</span>
      <NuxtLink v-if="item.href && index < items.length - 1" :to="item.href">
        {{ item.label }}
      </NuxtLink>
      <span v-else aria-current="page">{{ item.label }}</span>
    </template>
  </nav>
</template>
