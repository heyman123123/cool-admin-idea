<script setup lang="ts">
import type { Channel, Member, Site } from '~/types';

const props = defineProps<{
  site?: Site | null;
  channels?: Channel[];
  member?: Member | null;
}>();

const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const localePath = useLocalePath();
const { channelUrl, homeUrl } = useCmsUrl();
const route = useRoute();
const panel = ref<HTMLElement | null>(null);
const closeRef = ref<HTMLButtonElement | null>(null);

onMounted(async () => {
  document.body.style.overflow = 'hidden';
  await nextTick();
  closeRef.value?.focus();
  document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  document.removeEventListener('keydown', onKeydown);
});

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close');
    return;
  }
  if (event.key !== 'Tab' || !panel.value) return;
  const nodes = Array.from(
    panel.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
  ).filter((node) => node.offsetParent !== null);
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function logoutHref() {
  return props.member
    ? localePath('/account')
    : localePath({ path: '/login', query: { redirect: route.fullPath } });
}
</script>

<template>
  <div ref="panel" class="mobile-menu" role="dialog" aria-modal="true" :aria-label="t('nav.siteMenu')">
    <button
      ref="closeRef"
      type="button"
      class="mobile-menu__close"
      :aria-label="t('nav.closeMenu')"
      @click="emit('close')"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="1.6" />
      </svg>
    </button>
    <NuxtLink :to="homeUrl()" @click="emit('close')">{{ t('common.home') }}</NuxtLink>
    <NuxtLink
      v-for="channel in channels"
      :key="channel.id"
      :to="channelUrl(channel)"
      @click="emit('close')"
    >
      {{ channel.name || channel.code }}
    </NuxtLink>
    <NuxtLink :to="logoutHref()" @click="emit('close')">
      {{
        member
          ? t('header.accountWithName', { name: member.nickname || member.username })
          : t('header.loginOrRegister')
      }}
    </NuxtLink>
  </div>
</template>
