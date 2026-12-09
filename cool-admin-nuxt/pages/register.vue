<script setup lang="ts">
const { data: shell } = await useSiteShell();
const { t } = useI18n();
const localePath = useLocalePath();

const site = computed(() => shell.value?.site ?? null);
const siteName = computed(() => site.value?.name || t('common.siteFallback'));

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
  if (!username.value.trim()) next.username = t('auth.usernameRequired');
  if (!phone.value.trim() && !email.value.trim()) {
    next.phone = t('auth.phoneOrEmailRequired');
    next.email = t('auth.phoneOrEmailRequired');
  }
  if (phone.value.trim() && !/^[0-9+\-\s]{6,20}$/.test(phone.value.trim())) {
    next.phone = t('auth.phoneInvalid');
  }
  if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    next.email = t('auth.emailInvalid');
  }
  const passwordIssue = validatePassword(password.value);
  if (passwordIssue) next.password = t(passwordIssue);
  if (confirmPassword.value !== password.value) {
    next.confirmPassword = t('auth.passwordMismatch');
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
    window.location.assign(localePath('/account'));
  } catch (error: any) {
    formError.value =
      error?.data?.statusMessage ||
      error?.data?.message ||
      t('auth.registerFailed');
    submitting.value = false;
  }
}

useSeoMeta({
  title: () => `${t('auth.registerTitle')} · ${siteName.value}`,
  description: () => t('auth.seoRegisterDesc', { site: siteName.value }),
});
</script>

<template>
  <AuthShell
    :site="site"
    :title="t('auth.registerTitle')"
    :lead="t('auth.registerLead', { site: siteName })"
  >
    <FormAlert :message="formError" />

    <form novalidate @submit.prevent="submit">
      <FormField
        id="register-username"
        v-model="username"
        :label="t('auth.usernameLabel')"
        autocomplete="username"
        :error="errors.username"
        :hint="t('auth.usernameHint')"
        required
      />
      <FormField
        id="register-phone"
        v-model="phone"
        :label="t('auth.phoneLabel')"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        :error="errors.phone"
        :hint="t('auth.phoneHint')"
      />
      <FormField
        id="register-email"
        v-model="email"
        :label="t('auth.emailLabel')"
        type="email"
        inputmode="email"
        autocomplete="email"
        :error="errors.email"
        :hint="t('auth.phoneHint')"
      />
      <PasswordField
        id="register-password"
        v-model="password"
        :label="t('auth.password')"
        autocomplete="new-password"
        :error="errors.password"
        :hint="t(PASSWORD_RULE_KEY)"
        show-strength
        required
      />
      <PasswordField
        id="register-confirm"
        v-model="confirmPassword"
        :label="t('auth.confirmPassword')"
        autocomplete="new-password"
        :error="errors.confirmPassword"
        required
      />
      <button class="btn btn-primary" type="submit" :disabled="submitting">
        {{ submitting ? t('auth.registering') : t('auth.registerTitle') }}
      </button>
    </form>

    <p class="auth-form__switch">
      {{ t('auth.haveAccount') }}
      <NuxtLink :to="localePath('/login')">{{ t('auth.goLogin') }}</NuxtLink>
    </p>
  </AuthShell>
</template>
