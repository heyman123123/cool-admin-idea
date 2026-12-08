<script setup lang="ts">
import type { Site } from '~/types';

const props = withDefaults(
  defineProps<{
    site?: Site | null;
    title: string;
    lead?: string;
  }>(),
  { site: null, lead: '' }
);

const siteName = computed(() => props.site?.name || '内容站点');
const siteIntro = computed(
  () => props.site?.seo?.description || `欢迎来到 ${siteName.value}，登录后可管理个人资料。`
);
</script>

<template>
  <div class="container-shell">
    <div class="auth-shell">
      <aside class="auth-brand">
        <NuxtLink to="/" class="brand">{{ siteName }}</NuxtLink>
        <h2>读者，欢迎回来</h2>
        <p>{{ siteIntro }}</p>
      </aside>
      <div class="auth-form-wrap">
        <div class="auth-form">
          <NuxtLink to="/" class="meta">← 返回首页</NuxtLink>
          <h1 style="margin-top: 12px">{{ props.title }}</h1>
          <p v-if="props.lead" class="auth-form__lead">{{ props.lead }}</p>
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
