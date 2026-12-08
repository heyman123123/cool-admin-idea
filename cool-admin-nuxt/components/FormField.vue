<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    modelValue: string;
    type?: string;
    autocomplete?: string;
    error?: string | null;
    hint?: string | null;
    required?: boolean;
    placeholder?: string;
    inputmode?: 'text' | 'tel' | 'email';
  }>(),
  {
    type: 'text',
    autocomplete: undefined,
    error: null,
    hint: null,
    required: false,
    placeholder: '',
    inputmode: 'text',
  }
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value);
}
</script>

<template>
  <div class="field" :class="{ 'is-invalid': !!props.error }">
    <label :for="props.id">
      {{ props.label }}
      <span v-if="props.required" aria-hidden="true"> *</span>
    </label>
    <input
      :id="props.id"
      :value="props.modelValue"
      :type="props.type"
      :autocomplete="props.autocomplete"
      :placeholder="props.placeholder"
      :inputmode="props.inputmode"
      :required="props.required"
      :aria-invalid="props.error ? 'true' : undefined"
      :aria-describedby="props.error ? `${props.id}-error` : undefined"
      @input="onInput"
    />
    <p v-if="props.hint" class="hint">{{ props.hint }}</p>
    <p v-if="props.error" :id="`${props.id}-error`" class="error-text" role="alert">
      {{ props.error }}
    </p>
  </div>
</template>
