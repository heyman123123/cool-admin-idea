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

const { t } = useI18n();
const localePath = useLocalePath();
const siteName = computed(() => props.site?.name || t('common.siteFallback'));
const siteIntro = computed(
  () =>
    props.site?.seo?.description ||
    t('auth.welcomeIntro', { site: siteName.value })
);
</script>

<template>
  <div class="container-shell">
    <div class="auth-shell">
      <aside class="auth-brand">
        <NuxtLink :to="localePath('/')" class="brand">{{ siteName }}</NuxtLink>
        <h2>{{ t('auth.welcomeBack') }}</h2>
        <p>{{ siteIntro }}</p>
      </aside>
      <div class="auth-form-wrap">
        <div class="auth-form">
          <NuxtLink :to="localePath('/')" class="meta">{{ t('auth.backToHome') }}</NuxtLink>
          <h1 style="margin-top: 12px">{{ props.title }}</h1>
          <p v-if="props.lead" class="auth-form__lead">{{ props.lead }}</p>
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
