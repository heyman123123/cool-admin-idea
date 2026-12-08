<script setup lang="ts">
withDefaults(
  defineProps<{
    message?: string | null;
    type?: 'error' | 'success';
  }>(),
  { message: null, type: 'error' }
);
</script>

<template>
  <div
    v-if="message"
    class="form-alert"
    :class="type === 'error' ? 'form-alert--error' : 'form-alert--success'"
    :role="type === 'error' ? 'alert' : 'status'"
  >
    <span aria-hidden="true">{{ type === 'error' ? '!' : '✓' }}</span>
    <span>{{ message }}</span>
  </div>
</template>
