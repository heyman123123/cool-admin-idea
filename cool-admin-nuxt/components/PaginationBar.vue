<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    page: number;
    pages: number;
    path: string;
    query?: Record<string, string | undefined>;
  }>(),
  { query: () => ({}) }
);

const { t } = useI18n();

const items = computed<(number | null)[]>(() => {
  const total = Math.max(1, props.pages);
  const current = Math.min(Math.max(1, props.page), total);
  const set = new Set<number>([1, total]);
  for (let i = current - 2; i <= current + 2; i += 1) {
    if (i >= 1 && i <= total) set.add(i);
  }
  const sorted = Array.from(set).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) out.push(null);
    out.push(value);
  });
  return out;
});

function target(page: number) {
  const query: Record<string, string> = {};
  Object.entries(props.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query[key] = String(value);
  });
  if (page > 1) query.page = String(page);
  else delete query.page;
  return { path: props.path, query };
}
</script>

<template>
  <nav v-if="pages > 1" class="pagination" :aria-label="t('nav.pagination')">
    <NuxtLink
      v-if="page > 1"
      :to="target(page - 1)"
      :aria-label="t('nav.prevPage')"
      rel="prev"
    >
      ‹
    </NuxtLink>
    <span v-else class="is-disabled" aria-hidden="true">‹</span>

    <template v-for="(item, index) in items" :key="`${item ?? 'gap'}-${index}`">
      <span v-if="item === null" aria-hidden="true">…</span>
      <NuxtLink
        v-else
        :to="target(item)"
        :aria-current="item === page ? 'page' : undefined"
      >
        {{ item }}
      </NuxtLink>
    </template>

    <NuxtLink
      v-if="page < pages"
      :to="target(page + 1)"
      :aria-label="t('nav.nextPage')"
      rel="next"
    >
      ›
    </NuxtLink>
    <span v-else class="is-disabled" aria-hidden="true">›</span>
  </nav>
</template>
