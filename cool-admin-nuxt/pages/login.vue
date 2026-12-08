<script setup lang="ts">
import type { Channel, Site } from '~/types';

interface ShellData {
  site: Site;
  lang: string;
  channels: Channel[];
}

const route = useRoute();
const requestFetch = useRequestFetch();
const { data: shell } = await useAsyncData(
  'site-shell',
  () => requestFetch<ShellData>('/api/site'),
  { default: () => null }
);

const site = computed(() => shell.value?.site ?? null);
const siteName = computed(() => site.value?.name || '内容站点');

const identifier = ref('');
const password = ref('');
const formError = ref<string | null>(null);
const submitting = ref(false);

const redirectTarget = computed(() =>
  safeInternalPath(route.query.redirect, '/account')
);
const showRegistered = computed(() => String(route.query.registered || '') === '1');
const showExpired = computed(() => String(route.query.expired || '') === '1');

async function submit() {
  formError.value = null;
  if (!identifier.value.trim() || !password.value) {
    formError.value = '请输入账号和密码';
    return;
  }
  submitting.value = true;
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { identifier: identifier.value.trim(), password: password.value },
    });
    // 整页跳转，让 SSR 重新带出登录态
    window.location.assign(redirectTarget.value);
  } catch (error: any) {
    formError.value =
      error?.data?.statusMessage ||
      error?.data?.message ||
      '账号或密码错误';
    submitting.value = false;
  }
}

useSeoMeta({
  title: () => `登录 · ${siteName.value}`,
  description: () => `登录 ${siteName.value}，管理你的个人资料。`,
});
</script>

<template>
  <AuthShell
    :site="site"
    title="登录"
    lead="使用用户名、手机号或邮箱登录。"
  >
    <FormAlert v-if="showRegistered" type="success" message="注册成功，请登录。" />
    <FormAlert v-if="showExpired" type="error" message="登录已过期，请重新登录。" />
    <FormAlert :message="formError" />

    <form novalidate @submit.prevent="submit">
      <FormField
        id="login-identifier"
        v-model="identifier"
        label="用户名 / 手机号 / 邮箱"
        autocomplete="username"
        required
      />
      <PasswordField
        id="login-password"
        v-model="password"
        label="密码"
        autocomplete="current-password"
        required
      />
      <button class="btn btn-primary" type="submit" :disabled="submitting">
        {{ submitting ? '登录中…' : '登录' }}
      </button>
    </form>

    <p class="auth-form__switch">
      还没有账号？
      <NuxtLink :to="{ path: '/register', query: { redirect: route.query.redirect } }">
        立即注册
      </NuxtLink>
    </p>
  </AuthShell>
</template>
