<template>
	<div class="ai-kpi-card">
		<div class="ai-kpi-card__label">{{ label }}</div>
		<div class="ai-kpi-card__value">
			<span class="ai-kpi-card__num">{{ displayValue }}</span>
			<span v-if="unit" class="ai-kpi-card__unit">{{ unit }}</span>
		</div>
		<div class="ai-kpi-card__foot">
			<span v-if="hasDelta" class="ai-kpi-card__delta" :class="deltaClass">
				{{ deltaArrow }} {{ deltaText }}
			</span>
			<span v-else class="ai-kpi-card__hint">{{ hint || '—' }}</span>
		</div>
	</div>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-kpi-card'
});

import { computed } from 'vue';
import { formatNumber } from '../index';

const props = withDefaults(
	defineProps<{
		label: string;
		value: any;
		/** 单位，如 次 / token / ms / 个 */
		unit?: string;
		/** 环比，正负百分比，null 表示无 */
		delta?: number | null;
		/** 无环比时的补充说明 */
		hint?: string;
	}>(),
	{
		unit: '',
		delta: null,
		hint: ''
	}
);

const displayValue = computed(() => {
	if (props.value === null || props.value === undefined || props.value === '') return '-';
	const n = Number(props.value);
	return isFinite(n) ? formatNumber(n) : String(props.value);
});

const hasDelta = computed(() => props.delta !== null && props.delta !== undefined && isFinite(Number(props.delta)));

const deltaClass = computed(() => (Number(props.delta) > 0 ? 'is-up' : Number(props.delta) < 0 ? 'is-down' : 'is-flat'));

const deltaArrow = computed(() => (Number(props.delta) > 0 ? '▲' : Number(props.delta) < 0 ? '▼' : '—'));

const deltaText = computed(() => {
	const n = Number(props.delta);
	return `${Math.abs(n)}%`;
});
</script>

<style lang="scss" scoped>
.ai-kpi-card {
	min-width: 200px;
	min-height: 96px;
	box-sizing: border-box;
	padding: 18px 20px;
	border-radius: 10px;
	background: var(--el-bg-color);
	border: 1px solid var(--el-border-color-extra-light);
	box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
	display: flex;
	flex-direction: column;
	justify-content: space-between;
	transition: all 0.2s ease;

	&__label {
		font-size: 13px;
		color: var(--el-text-color-secondary);
		line-height: 1.5;
	}

	&__value {
		display: flex;
		align-items: baseline;
		gap: 6px;
		margin: 8px 0 6px;
	}

	&__num {
		font-size: 28px;
		font-weight: 600;
		line-height: 1.2;
		color: var(--el-text-color-primary);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	&__unit {
		font-size: 12px;
		color: var(--el-text-color-secondary);
	}

	&__foot {
		font-size: 12px;
		line-height: 1.4;
	}

	&__delta {
		font-weight: 500;

		&.is-up {
			color: var(--el-color-success);
		}
		&.is-down {
			color: var(--el-color-danger);
		}
		&.is-flat {
			color: var(--el-text-color-secondary);
		}
	}

	&__hint {
		color: var(--el-text-color-placeholder);
	}
}
</style>
