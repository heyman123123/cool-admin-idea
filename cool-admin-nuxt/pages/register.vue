<script setup lang="ts">
import type { Channel, Site } from '~/types';

interface ShellData {
  site: Site;
  lang: string;
  channels: Channel[];
}

const requestFetch = useRequestFetch();
const { data: shell } = await useAsyncData(
  'site-shell',
  () => requestFetch<ShellData>('/api/site'),
  { default: () => null }
);

const site = computed(() => shell.value?.site ?? null);
const siteName = computed(() => site.value?.name || '内容站点');

const username = ref('');
const phone = ref('');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const errors = ref<Record<string, string>>({});
const formError = ref<string | null>(null);
const submitting = ref(false);

function validate(): boolean {
  const next: Record<string, string> = {};
  if (!username.value.trim()) next.username = '请输入用户名';
  if (!phone.value.trim() && !email.value.trim()) {
    next.phone = '手机号与邮箱至少填写一项';
    next.email = '手机号与邮箱至少填写一项';
  }
  if (phone.value.trim() && !/^[0-9+\-\s]{6,20}$/.test(phone.value.trim())) {
    next.phone = '手机号格式不正确';
  }
  if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    next.email = '邮箱格式不正确';
  }
  const passwordIssue = validatePassword(password.value);
  if (passwordIssue) next.password = passwordIssue;
  if (confirmPassword.value !== password.value) {
    next.confirmPassword = '两次输入的密码不一致';
  }
  errors.value = next;
  return Object.keys(next).length === 0;
}

async function submit() {
  formError.value = null;
  if (!validate()) return;
  submitting.value = true;
  try {
    await $fetch('/api/auth/register', {
      method: 'POST',
      body: {
        username: username.value.trim(),
        phone: phone.value.trim() || undefined,
        email: email.value.trim() || undefined,
        password: password.value,
      },
    });
    window.location.assign('/account');
  } catch (error: any) {
    formError.value =
      error?.data?.statusMessage || error?.data?.message || '注册失败，请稍后再试';
    submitting.value = false;
  }
}

useSeoMeta({
  title: () => `创建账号 · ${siteName.value}`,
  description: () => `注册 ${siteName.value} 账号。`,
});
</script>

<template>
  <AuthShell
    :site="site"
    title="创建账号"
    :lead="`注册后即可在 ${siteName} 管理个人资料。`"
  >
    <FormAlert :message="formError" />

    <form novalidate @submit.prevent="submit">
      <FormField
        id="register-username"
        v-model="username"
        label="用户名"
        autocomplete="username"
        :error="errors.username"
        hint="3–32 位，作为站内登录名"
        required
      />
      <FormField
        id="register-phone"
        v-model="phone"
        label="手机号"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        :error="errors.phone"
        hint="选填，手机号与邮箱至少填写一项"
      />
      <FormField
        id="register-email"
        v-model="email"
        label="邮箱"
        type="email"
        inputmode="email"
        autocomplete="email"
        :error="errors.email"
        hint="选填，手机号与邮箱至少填写一项"
      />
      <PasswordField
        id="register-password"
        v-model="password"
        label="密码"
        autocomplete="new-password"
        :error="errors.password"
        :hint="PASSWORD_RULE"
        show-strength
        required
      />
      <PasswordField
        id="register-confirm"
        v-model="confirmPassword"
        label="确认密码"
        autocomplete="new-password"
        :error="errors.confirmPassword"
        required
      />
      <button class="btn btn-primary" type="submit" :disabled="submitting">
        {{ submitting ? '创建中…' : '创建账号' }}
      </button>
    </form>

    <p class="auth-form__switch">
      已有账号？
      <NuxtLink to="/login">去登录</NuxtLink>
    </p>
  </AuthShell>
</template>
