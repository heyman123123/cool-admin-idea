<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();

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
      title: '访问过于频繁',
      description: countdown.value > 0 ? `请在 ${countdown.value} 秒后重试。` : '可以重新尝试访问。',
    };
  }
  if (status.value === 404) {
    const isSite = rawMessage.value.includes('站点');
    return {
      title: isSite ? '站点不存在或已停用' : '页面走丢了',
      description: isSite
        ? '当前域名未匹配到任何站点，请检查访问地址。'
        : '链接可能已失效，或内容已下线。',
    };
  }
  return {
    title: '内容暂时无法加载',
    description: '服务出现了一点问题，请稍后重试。',
  };
});

function goHome() {
  clearError({ redirect: '/' });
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
          {{ status === 429 && countdown > 0 ? `${countdown} 秒后重试` : '重试' }}
        </button>
        <NuxtLink v-if="status !== 404 || !rawMessage.includes('站点')" to="/" class="btn btn-secondary">
          回首页
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
