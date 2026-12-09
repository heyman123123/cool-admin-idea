<script setup lang="ts">
import type { Member } from '~/types';

definePageMeta({ middleware: 'auth' });

const { data: shell } = await useSiteShell();
const { t } = useI18n();
const localePath = useLocalePath();

const member = useState<Member | null>('member', () => null);
const site = computed(() => shell.value?.site ?? null);
const siteName = computed(() => site.value?.name || t('common.siteFallback'));

const activeTab = ref<'profile' | 'security'>('profile');
const nickname = ref(member.value?.nickname || '');
const profileMessage = ref<string | null>(null);
const profileError = ref<string | null>(null);
const profileSaving = ref(false);

const oldPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const passwordMessage = ref<string | null>(null);
const passwordError = ref<string | null>(null);
const passwordSaving = ref(false);

const initial = computed(() =>
  (member.value?.nickname || member.value?.username || '?').trim().slice(0, 1)
);
const joinedAt = computed(() => formatDate(member.value?.createTime).slice(0, 10));

function redirectToLogin() {
  window.location.assign(localePath({ path: '/login', query: { redirect: '/account' } }));
}

async function saveProfile() {
  profileMessage.value = null;
  profileError.value = null;
  if (!nickname.value.trim()) {
    profileError.value = t('auth.nicknameRequired');
    return;
  }
  profileSaving.value = true;
  try {
    const result = await $fetch<{ member: Member }>('/api/auth/profile', {
      method: 'PATCH',
      body: { nickname: nickname.value.trim() },
    });
    member.value = result.member;
    nickname.value = result.member.nickname || '';
    profileMessage.value = t('auth.profileSaved');
  } catch (error: any) {
    if (error?.statusCode === 401) {
      redirectToLogin();
      return;
    }
    profileError.value =
      error?.data?.statusMessage || error?.data?.message || t('auth.profileFailed');
  } finally {
    profileSaving.value = false;
  }
}

async function savePassword() {
  passwordMessage.value = null;
  passwordError.value = null;
  const issue = validatePassword(newPassword.value);
  if (issue) {
    passwordError.value = t(issue);
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = t('auth.newPasswordMismatch');
    return;
  }
  passwordSaving.value = true;
  try {
    await $fetch('/api/auth/password', {
      method: 'PATCH',
      body: {
        oldPassword: oldPassword.value,
        password: newPassword.value,
      },
    });
    passwordMessage.value = t('auth.passwordSaved');
    oldPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
  } catch (error: any) {
    if (error?.statusCode === 401) {
      redirectToLogin();
      return;
    }
    passwordError.value =
      error?.data?.statusMessage || error?.data?.message || t('auth.passwordFailed');
  } finally {
    passwordSaving.value = false;
  }
}

async function logout() {
  try {
    await $fetch('/api/auth/logout', { method: 'POST' });
  } finally {
    window.location.assign(localePath('/'));
  }
}

useSeoMeta({
  title: () => t('auth.seoAccountTitle', { site: siteName.value }),
  description: () => t('auth.seoAccountDesc', { site: siteName.value }),
  robots: 'noindex',
});
</script>

<template>
  <div class="container-shell">
    <div v-if="member" class="account-head">
      <span class="avatar avatar--lg" aria-hidden="true">{{ initial }}</span>
      <div class="grow">
        <h1>{{ member.nickname || member.username }}</h1>
        <p class="meta">
          {{ member.username }}
          <template v-if="member.phone"> · {{ maskPhone(member.phone) }}</template>
          <template v-if="member.email"> · {{ maskEmail(member.email) }}</template>
          <template v-if="joinedAt"> · {{ t('auth.memberSince', { since: joinedAt }) }}</template>
        </p>
      </div>
      <button type="button" class="btn btn-secondary" @click="logout">
        {{ t('common.logout') }}
      </button>
    </div>

    <div v-if="member" class="tabs" role="tablist" :aria-label="t('auth.tabsAria')">
      <button
        id="tab-profile"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'profile'"
        :aria-controls="'panel-profile'"
        @click="activeTab = 'profile'"
      >
        {{ t('auth.tabProfile') }}
      </button>
      <button
        id="tab-security"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'security'"
        :aria-controls="'panel-security'"
        @click="activeTab = 'security'"
      >
        {{ t('auth.tabSecurity') }}
      </button>
    </div>

    <section
      v-if="member && activeTab === 'profile'"
      id="panel-profile"
      role="tabpanel"
      aria-labelledby="tab-profile"
      class="panel"
    >
      <h2>{{ t('auth.profileHeading') }}</h2>
      <FormAlert :message="profileMessage" type="success" />
      <FormAlert :message="profileError" />
      <form novalidate @submit.prevent="saveProfile">
        <FormField
          id="account-nickname"
          v-model="nickname"
          :label="t('auth.nickname')"
          autocomplete="nickname"
          :hint="t('auth.nicknameHint')"
        />
        <div class="field">
          <label for="account-phone">{{ t('auth.phoneLabel') }}</label>
          <input
            id="account-phone"
            :value="maskPhone(member.phone)"
            type="text"
            readonly
            disabled
          />
          <p class="hint">{{ t('auth.readonlyHint') }}</p>
        </div>
        <div class="field">
          <label for="account-email">{{ t('auth.emailLabel') }}</label>
          <input
            id="account-email"
            :value="maskEmail(member.email)"
            type="text"
            readonly
            disabled
          />
        </div>
        <button class="btn btn-primary" type="submit" :disabled="profileSaving">
          {{ profileSaving ? t('common.saving') : t('common.save') }}
        </button>
      </form>
    </section>

    <section
      v-if="member && activeTab === 'security'"
      id="panel-security"
      role="tabpanel"
      aria-labelledby="tab-security"
      class="panel"
    >
      <h2>{{ t('auth.passwordHeading') }}</h2>
      <FormAlert :message="passwordMessage" type="success" />
      <FormAlert :message="passwordError" />
      <form novalidate @submit.prevent="savePassword">
        <PasswordField
          id="account-old-password"
          v-model="oldPassword"
          :label="t('auth.currentPassword')"
          autocomplete="current-password"
          required
        />
        <PasswordField
          id="account-new-password"
          v-model="newPassword"
          :label="t('auth.newPassword')"
          autocomplete="new-password"
          :hint="t(PASSWORD_RULE_KEY)"
          show-strength
          required
        />
        <PasswordField
          id="account-confirm-password"
          v-model="confirmPassword"
          :label="t('auth.confirmNewPassword')"
          autocomplete="new-password"
          required
        />
        <button class="btn btn-primary" type="submit" :disabled="passwordSaving">
          {{ passwordSaving ? t('auth.updating') : t('auth.updatePassword') }}
        </button>
      </form>
    </section>
  </div>
</template>
