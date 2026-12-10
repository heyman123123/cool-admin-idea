<script setup lang="ts">
import type { Channel, Site } from '~/types';

const props = withDefaults(
  defineProps<{ site?: Site | null; channels?: Channel[] }>(),
  { site: null, channels: () => [] }
);

const { t } = useI18n();
const { channelUrl } = useCmsUrl();
const year = new Date().getFullYear();
const siteName = computed(() => props.site?.name || t('common.siteFallback'));
</script>

<template>
  <footer class="site-footer">
    <div class="container-shell site-footer__row">
      <div>
        <div class="brand" style="font-size: 20px">{{ siteName }}</div>
        <p>© {{ year }} {{ siteName }}</p>
      </div>
      <nav :aria-label="t('nav.footer')">
        <NuxtLink
          v-for="channel in channels"
          :key="channel.id"
          :to="channelUrl(channel)"
        >
          {{ channel.name || channel.code }}
        </NuxtLink>
      </nav>
      <div v-if="site?.langs?.length" class="meta">
        {{ t('footer.languages', { langs: site.langs.join(' / ') }) }}
      </div>
    </div>
  </footer>
</template>
