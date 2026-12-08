<script setup lang="ts">
import type { Channel, Site } from '~/types';

const props = withDefaults(
  defineProps<{ site?: Site | null; channels?: Channel[] }>(),
  { site: null, channels: () => [] }
);

const year = new Date().getFullYear();
const siteName = computed(() => props.site?.name || '内容站点');
</script>

<template>
  <footer class="site-footer">
    <div class="container-shell site-footer__row">
      <div>
        <div class="brand" style="font-size: 20px">{{ siteName }}</div>
        <p>© {{ year }} {{ siteName }}</p>
      </div>
      <nav aria-label="页脚栏目导航">
        <NuxtLink
          v-for="channel in channels"
          :key="channel.id"
          :to="channelHref(channel)"
        >
          {{ channel.name || channel.code }}
        </NuxtLink>
      </nav>
      <div v-if="site?.langs?.length" class="meta">
        语言：{{ site.langs.join(' / ') }}
      </div>
    </div>
  </footer>
</template>
