<script setup lang="ts">
import type { Channel, Member, Site } from '~/types';

const props = withDefaults(
  defineProps<{
    site?: Site | null;
    channels?: Channel[];
    member?: Member | null;
  }>(),
  { site: null, channels: () => [], member: null }
);

const { t, locale } = useI18n();
const localePath = useLocalePath();
const { channelUrl, homeUrl } = useCmsUrl();
const switchLocalePath = useSwitchLocalePath();
const route = useRoute();
const menuOpen = ref(false);
const toggleRef = ref<HTMLButtonElement | null>(null);

const roots = computed(() => (props.channels || []).slice(0, 7));
const siteName = computed(() => props.site?.name || t('common.siteFallback'));
const brandLabel = computed(() => t('header.brandHome', { site: siteName.value }));
const loginHref = computed(() =>
  localePath({ path: '/login', query: { redirect: route.fullPath } })
);
const initial = computed(() =>
  (props.member?.nickname || props.member?.username || '?').trim().slice(0, 1)
);

function switchLang(code: string) {
  if (code === locale.value) return;
  const target = switchLocalePath(code as any) || '/';
  window.location.assign(target);
}

function closeMenu() {
  menuOpen.value = false;
  nextTick(() => toggleRef.value?.focus());
}
</script>

<template>
  <header class="site-header">
    <div class="container-shell site-header__row">
      <NuxtLink :to="homeUrl()" class="brand" :aria-label="brandLabel">
        <img v-if="site?.logo" :src="site.logo" :alt="siteName" />
        <span v-else>{{ siteName }}</span>
      </NuxtLink>

      <nav class="nav-main" :aria-label="t('nav.main')">
        <NuxtLink
          v-for="channel in roots"
          :key="channel.id"
          :to="channelUrl(channel)"
          :aria-current="isActivePath(route.path, channelUrl(channel)) ? 'page' : undefined"
        >
          {{ channel.name || channel.code }}
        </NuxtLink>
      </nav>

      <div class="header-tools">
        <div
          v-if="(site?.langs?.length || 0) > 1"
          class="lang-switch"
          :aria-label="t('header.switchLang')"
        >
          <button
            v-for="item in site?.langs"
            :key="item"
            type="button"
            :aria-pressed="item === locale"
            @click="switchLang(item)"
          >
            {{ item }}
          </button>
        </div>

        <NuxtLink v-if="member" :to="localePath('/account')" class="account-link">
          <span class="avatar" aria-hidden="true">{{ initial }}</span>
          <span>{{ member.nickname || member.username }}</span>
        </NuxtLink>
        <NuxtLink v-else :to="loginHref" class="account-link">
          {{ t('common.login') }}
        </NuxtLink>

        <button
          ref="toggleRef"
          type="button"
          class="menu-toggle"
          :aria-label="t('nav.openMenu')"
          :aria-expanded="menuOpen"
          @click="menuOpen = true"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.6" />
          </svg>
        </button>
      </div>
    </div>

    <MobileMenu
      v-if="menuOpen"
      :site="site"
      :channels="channels"
      :member="member"
      @close="closeMenu"
    />
  </header>
</template>