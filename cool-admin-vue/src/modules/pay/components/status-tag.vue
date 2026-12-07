<template>
	<el-tag :type="item.type" effect="plain" disable-transitions round>
		<span class="dot" :class="'is-' + item.type" />
		{{ item.label }}
	</el-tag>
</template>

<script lang="ts" setup>
import { computed } from 'vue';

defineOptions({ name: 'pay-status-tag' });

const props = defineProps<{
	value?: number | string | null;
	map: Record<number, { label: string; type: any }>;
}>();

const item = computed(() => {
	const v = Number(props.value);
	return props.map[v] || { label: props.value == null ? '-' : String(props.value), type: 'info' };
});
</script>

<style lang="scss" scoped>
.dot {
	display: inline-block;
	width: 6px;
	height: 6px;
	border-radius: 50%;
	margin-right: 6px;
	vertical-align: middle;
	background-color: currentColor;

	&.is-success {
		background-color: var(--el-color-success);
	}
	&.is-danger {
		background-color: var(--el-color-danger);
	}
	&.is-warning {
		background-color: var(--el-color-warning);
	}
	&.is-primary {
		background-color: var(--el-color-primary);
	}
	&.is-info {
		background-color: var(--el-color-info);
	}
}
</style>
