<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    modelValue: string;
    autocomplete?: string;
    error?: string | null;
    hint?: string | null;
    required?: boolean;
    showStrength?: boolean;
  }>(),
  {
    autocomplete: 'current-password',
    error: null,
    hint: null,
    required: false,
    showStrength: false,
  }
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const { t } = useI18n();
const visible = ref(false);
const strength = computed(() => passwordStrength(props.modelValue));
const strengthLabel = computed(() =>
  strength.value.key ? t(strength.value.key) : t('auth.strengthEmpty')
);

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
    <div class="password-wrap">
      <input
        :id="props.id"
        :value="props.modelValue"
        :type="visible ? 'text' : 'password'"
        :autocomplete="props.autocomplete"
        :required="props.required"
        :aria-invalid="props.error ? 'true' : undefined"
        :aria-describedby="props.error ? `${props.id}-error` : undefined"
        @input="onInput"
      />
      <button
        type="button"
        class="password-toggle"
        :aria-label="visible ? t('auth.hidePassword') : t('auth.showPassword')"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        {{ visible ? t('auth.hide') : t('auth.show') }}
      </button>
    </div>
    <template v-if="props.showStrength">
      <div class="strength" aria-hidden="true">
        <span
          v-for="index in 4"
          :key="index"
          :class="index <= strength.level ? `is-on-${strength.level}` : ''"
        />
      </div>
      <p class="hint" role="status">{{ t('auth.strength', { label: strengthLabel }) }}</p>
    </template>
    <p v-if="props.hint" class="hint">{{ props.hint }}</p>
    <p v-if="props.error" :id="`${props.id}-error`" class="error-text" role="alert">
      {{ props.error }}
    </p>
  </div>
</template>
