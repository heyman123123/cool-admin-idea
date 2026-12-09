<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();
const { t } = useI18n();
const localePath = useLocalePath();

const status = computed(() => Number(props.error?.statusCode || 500));
const rawMessage = computed(() => String(props.error?.statusMessage || ''));
const retryAfter = computed(() =>
  Math.max(0, Number((props.error?.data as any)?.retryAfter || 0))
);
const countdown = ref(retryAfter.value);
let timer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  if (status.value === 429 && countdown.value > 0) {
    timer = setInterval(() => {
      if (countdown.value > 0) countdown.value -= 1;
      if (countdown.value <= 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    }, 1000);
  }
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

const content = computed(() => {
  if (status.value === 429) {
    return {
      title: t('error.tooManyRequests'),
      description:
        countdown.value > 0
          ? t('error.retryAfter', { seconds: countdown.value })
          : t('error.retryReady'),
    };
  }
  if (status.value === 404) {
    const isSite = (props.error?.data as any)?.scope === 'site';
    return {
      title: isSite ? t('error.siteNotFound') : t('error.pageNotFound'),
      description: isSite ? t('error.siteNotFoundDesc') : t('error.pageNotFoundDesc'),
    };
  }
  return {
    title: t('error.serverTitle'),
    description: t('error.serverDesc'),
  };
});

function goHome() {
  clearError({ redirect: localePath('/') });
}

function retry() {
  if (status.value === 429 && countdown.value > 0) return;
  const path = useRoute().fullPath;
  clearError({ redirect: path });
}
</script>

<template>
  <div class="container-shell">
    <div class="error-page">
      <div class="error-code">{{ status }}</div>
      <h1>{{ content.title }}</h1>
      <p>{{ content.description }}</p>
      <div class="error-actions">
        <button
          v-if="status === 429 || status >= 500"
          type="button"
          class="btn btn-primary"
          :disabled="status === 429 && countdown > 0"
          @click="retry"
        >
          {{ status === 429 && countdown > 0 ? t('common.retryIn', { seconds: countdown }) : t('common.retry') }}
        </button>
        <NuxtLink
          v-if="status !== 404 || (error?.data as any)?.scope !== 'site'"
          :to="localePath('/')"
          class="btn btn-secondary"
        >
          {{ t('common.backHome') }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
