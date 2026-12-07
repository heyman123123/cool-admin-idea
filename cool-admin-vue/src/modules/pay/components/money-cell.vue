<template>
	<span class="money-cell" :class="{ 'is-neg': negative }">
		{{ display }}
	</span>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { formatMoney } from '../utils';

defineOptions({ name: 'pay-money-cell' });

const props = defineProps<{
	value?: string | number;
	currency?: string;
	decimals?: number;
}>();

const display = computed(() => {
	const v = formatMoney(props.value, props.decimals ?? 2);
	return props.currency ? `${v} ${props.currency}` : v;
});

const negative = computed(() => String(props.value || '0').startsWith('-'));
</script>

<style lang="scss" scoped>
.money-cell {
	font-variant-numeric: tabular-nums;
	font-feature-settings: 'tnum';
	text-align: right;
	display: inline-block;
	min-width: 80px;
	white-space: nowrap;

	&.is-neg {
		color: var(--el-color-danger);
	}
}
</style>
