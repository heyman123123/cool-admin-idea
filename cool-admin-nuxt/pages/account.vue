<script setup lang="ts">
import type { Channel, Member, Site } from '~/types';

definePageMeta({ middleware: 'auth' });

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

const member = useState<Member | null>('member', () => null);
const site = computed(() => shell.value?.site ?? null);
const siteName = computed(() => site.value?.name || '内容站点');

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
  window.location.assign('/login?redirect=%2Faccount');
}

async function saveProfile() {
  profileMessage.value = null;
  profileError.value = null;
  if (!nickname.value.trim()) {
    profileError.value = '昵称不能为空';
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
    profileMessage.value = '资料已更新';
  } catch (error: any) {
    if (error?.statusCode === 401) {
      redirectToLogin();
      return;
    }
    profileError.value =
      error?.data?.statusMessage || error?.data?.message || '资料更新失败';
  } finally {
    profileSaving.value = false;
  }
}

async function savePassword() {
  passwordMessage.value = null;
  passwordError.value = null;
  const issue = validatePassword(newPassword.value);
  if (issue) {
    passwordError.value = issue;
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = '两次输入的新密码不一致';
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
    passwordMessage.value = '密码已更新';
    oldPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
  } catch (error: any) {
    if (error?.statusCode === 401) {
      redirectToLogin();
      return;
    }
    passwordError.value =
      error?.data?.statusMessage || error?.data?.message || '密码更新失败';
  } finally {
    passwordSaving.value = false;
  }
}

async function logout() {
  try {
    await $fetch('/api/auth/logout', { method: 'POST' });
  } finally {
    window.location.assign('/');
  }
}

useSeoMeta({
  title: () => `个人中心 · ${siteName.value}`,
  description: () => `${siteName.value} 会员个人中心。`,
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
          <template v-if="joinedAt"> · 会员自 {{ joinedAt }}</template>
        </p>
      </div>
      <button type="button" class="btn btn-secondary" @click="logout">退出登录</button>
    </div>

    <div v-if="member" class="tabs" role="tablist" aria-label="个人中心">
      <button
        id="tab-profile"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'profile'"
        :aria-controls="'panel-profile'"
        @click="activeTab = 'profile'"
      >
        资料
      </button>
      <button
        id="tab-security"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'security'"
        :aria-controls="'panel-security'"
        @click="activeTab = 'security'"
      >
        安全
      </button>
    </div>

    <section
      v-if="member && activeTab === 'profile'"
      id="panel-profile"
      role="tabpanel"
      aria-labelledby="tab-profile"
      class="panel"
    >
      <h2>个人资料</h2>
      <FormAlert :message="profileMessage" type="success" />
      <FormAlert :message="profileError" />
      <form novalidate @submit.prevent="saveProfile">
        <FormField
          id="account-nickname"
          v-model="nickname"
          label="昵称"
          autocomplete="nickname"
          hint="展示在站内，最多 100 个字符"
        />
        <div class="field">
          <label for="account-phone">手机号</label>
          <input
            id="account-phone"
            :value="maskPhone(member.phone)"
            type="text"
            readonly
            disabled
          />
          <p class="hint">手机号与邮箱暂不支持自助修改</p>
        </div>
        <div class="field">
          <label for="account-email">邮箱</label>
          <input
            id="account-email"
            :value="maskEmail(member.email)"
            type="text"
            readonly
            disabled
          />
        </div>
        <button class="btn btn-primary" type="submit" :disabled="profileSaving">
          {{ profileSaving ? '保存中…' : '保存修改' }}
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
      <h2>修改密码</h2>
      <FormAlert :message="passwordMessage" type="success" />
      <FormAlert :message="passwordError" />
      <form novalidate @submit.prevent="savePassword">
        <PasswordField
          id="account-old-password"
          v-model="oldPassword"
          label="当前密码"
          autocomplete="current-password"
          required
        />
        <PasswordField
          id="account-new-password"
          v-model="newPassword"
          label="新密码"
          autocomplete="new-password"
          :hint="PASSWORD_RULE"
          show-strength
          required
        />
        <PasswordField
          id="account-confirm-password"
          v-model="confirmPassword"
          label="确认新密码"
          autocomplete="new-password"
          required
        />
        <button class="btn btn-primary" type="submit" :disabled="passwordSaving">
          {{ passwordSaving ? '更新中…' : '更新密码' }}
        </button>
      </form>
    </section>
  </div>
</template>
