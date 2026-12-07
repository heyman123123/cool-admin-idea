<template>
	<el-tag
		v-if="current"
		:type="current.type || 'info'"
		effect="light"
		round
		size="small"
		class="ai-status-tag"
		disable-transitions
	>
		<el-icon v-if="showIcon" class="ai-status-tag__icon">
			<component :is="iconOf(current.type)" />
		</el-icon>
		<span>{{ current.label }}</span>
	</el-tag>
	<el-tag
		v-else
		type="info"
		effect="light"
		round
		size="small"
		class="ai-status-tag"
		disable-transitions
	>
		{{ rawLabel }}
	</el-tag>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-status-tag'
});

import { computed } from 'vue';
import {
	CircleCheckFilled,
	CircleCloseFilled,
	InfoFilled,
	RemoveFilled,
	WarningFilled
} from '@element-plus/icons-vue';

interface StatusOption {
	label: string;
	value: any;
	type?: 'success' | 'warning' | 'danger' | 'info' | 'primary';
}

const props = withDefaults(
	defineProps<{
		/** 当前状态值 */
		value: any;
		/** 状态字典，如 [{ label:'正常', value:1, type:'success' }] */
		options?: StatusOption[];
		/** 是否显示图标（三重编码：图标 + 文字 + 颜色） */
		showIcon?: boolean;
	}>(),
	{
		options: () => [],
		showIcon: true
	}
);

const current = computed<StatusOption | undefined>(() =>
	props.options.find(o => o.value === props.value)
);

const rawLabel = computed(() => (props.value === null || props.value === undefined ? '-' : String(props.value)));

function iconOf(type?: string) {
	switch (type) {
		case 'success':
			return CircleCheckFilled;
		case 'warning':
			return WarningFilled;
		case 'danger':
			return CircleCloseFilled;
		case 'info':
			return RemoveFilled;
		default:
			return InfoFilled;
	}
}
</script>

<style lang="scss" scoped>
.ai-status-tag {
	display: inline-flex;
	align-items: center;
	gap: 3px;
	border: none;
	font-weight: 500;

	&__icon {
		font-size: 12px;
	}
}
</style>
