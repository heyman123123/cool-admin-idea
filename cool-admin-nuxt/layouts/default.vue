<script setup lang="ts">
import type { Channel, Member, Site } from '~/types';

const requestFetch = useRequestFetch();
const { data: shell } = await useSiteShell();

const route = useRoute();
const siteQuery = computed(() => ({
  site: route.query.site ? String(route.query.site) : undefined,
  lang: route.query.lang ? String(route.query.lang) : undefined,
}));
const { data: me } = await useAsyncData(
  'auth-member',
  async () => {
    try {
      return await requestFetch<{ member: Member }>('/api/auth/me', {
        query: siteQuery.value,
      });
    } catch {
      return null;
    }
  },
  { default: () => null }
);

const memberState = useState<Member | null>('member', () => null);
if (me.value?.member) memberState.value = me.value.member;

const site = computed<Site | null>(() => shell.value?.site ?? null);
const channels = computed<Channel[]>(() => shell.value?.channels ?? []);
</script>

<template>
  <div>
    <a class="skip-link" href="#main">跳到正文</a>
    <SiteHeader :site="site" :channels="channels" :member="memberState" />
    <main id="main">
      <slot />
    </main>
    <SiteFooter :site="site" :channels="channels" />
  </div>
</template>
