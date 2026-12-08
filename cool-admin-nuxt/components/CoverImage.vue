<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    src?: string | null;
    alt?: string;
    ratio?: '4x3' | '16x10' | '16x9';
    seed?: number;
    label?: string;
    eager?: boolean;
  }>(),
  {
    src: null,
    alt: '',
    ratio: '16x10',
    seed: 0,
    label: '',
    eager: false,
  }
);

const ratioClass = computed(() => `ratio-${props.ratio}`);
const variant = computed(() => Math.abs(Number(props.seed) || 0) % 4);
const initial = computed(() => (props.label || '').trim().slice(0, 1));
</script>

<template>
  <div class="cover-frame" :class="ratioClass">
    <img
      v-if="src"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : 'auto'"
    />
    <div
      v-else
      class="cover-placeholder"
      :class="`cover-placeholder--${variant}`"
      aria-hidden="true"
    >
      {{ initial }}
    </div>
  </div>
</template>
