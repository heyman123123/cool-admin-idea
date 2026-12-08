<script setup lang="ts">
import type { Channel, Member, Site } from '~/types';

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

const { data: me } = await useAsyncData(
  'auth-member',
  async () => {
    try {
      return await requestFetch<{ member: Member }>('/api/auth/me');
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
