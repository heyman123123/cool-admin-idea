<template>
	<div class="ai-quota-bar">
		<div class="ai-quota-bar__track">
			<div class="ai-quota-bar__fill" :style="{ width: fillWidth, background: color }" />
		</div>
		<span v-if="showText" class="ai-quota-bar__text" :style="{ color }">{{ percentText }}</span>
	</div>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-quota-bar'
});

import { computed } from 'vue';

const props = withDefaults(
	defineProps<{
		/** 已用百分比（0-100+） */
		value: number;
		/** 是否在右侧显示百分比文字 */
		showText?: boolean;
	}>(),
	{
		showText: true
	}
);

const safeValue = computed(() => {
	const n = Number(props.value);
	return isFinite(n) ? Math.max(0, n) : 0;
});

const fillWidth = computed(() => `${Math.min(safeValue.value, 100)}%`);

const color = computed(() => {
	if (safeValue.value > 100) return 'var(--el-color-danger)';
	if (safeValue.value >= 80) return 'var(--el-color-warning)';
	return 'var(--el-color-primary)';
});

const percentText = computed(() => `${Math.round(safeValue.value)}%`);
</script>

<style lang="scss" scoped>
.ai-quota-bar {
	display: flex;
	align-items: center;
	gap: 8px;

	&__track {
		flex: 1;
		height: 6px;
		border-radius: 3px;
		background: var(--el-fill-color);
		overflow: hidden;
	}

	&__fill {
		height: 100%;
		border-radius: 3px;
		transition: width 0.3s ease;
	}

	&__text {
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
}
</style>
