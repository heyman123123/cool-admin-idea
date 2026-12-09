<script setup lang="ts">
const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();
const { data: shell } = await useSiteShell();

const site = computed(() => shell.value?.site ?? null);
const siteName = computed(() => site.value?.name || t('common.siteFallback'));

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
    formError.value = t('auth.missingCredentials');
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
      t('auth.wrongCredentials');
    submitting.value = false;
  }
}

useSeoMeta({
  title: () => `${t('auth.loginTitle')} · ${siteName.value}`,
  description: () => t('auth.seoLoginDesc', { site: siteName.value }),
});
</script>

<template>
  <AuthShell
    :site="site"
    :title="t('auth.loginTitle')"
    :lead="t('auth.loginLead')"
  >
    <FormAlert
      v-if="showRegistered"
      type="success"
      :message="t('auth.registered')"
    />
    <FormAlert v-if="showExpired" type="error" :message="t('auth.expired')" />
    <FormAlert :message="formError" />

    <form novalidate @submit.prevent="submit">
      <FormField
        id="login-identifier"
        v-model="identifier"
        :label="t('auth.identifier')"
        autocomplete="username"
        required
      />
      <PasswordField
        id="login-password"
        v-model="password"
        :label="t('auth.password')"
        autocomplete="current-password"
        required
      />
      <button class="btn btn-primary" type="submit" :disabled="submitting">
        {{ submitting ? t('auth.loggingIn') : t('common.login') }}
      </button>
    </form>

    <p class="auth-form__switch">
      {{ t('auth.noAccount') }}
      <NuxtLink
        :to="localePath({ path: '/register', query: { redirect: route.query.redirect } })"
      >
        {{ t('auth.registerNow') }}
      </NuxtLink>
    </p>
  </AuthShell>
</template>
