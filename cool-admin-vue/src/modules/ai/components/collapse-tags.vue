<template>
	<span v-if="!list.length" class="text-muted">{{ emptyText }}</span>
	<span v-else class="collapse-tags">
		<el-tag size="small" effect="plain" class="collapse-tags__main">{{ list[0] }}</el-tag>
		<el-tooltip
			v-if="list.length > 1"
			placement="top"
			:show-after="200"
			popper-class="collapse-tags-popper"
		>
			<template #content>
				<div class="collapse-tags__all">
					<div v-for="item in list" :key="item" class="collapse-tags__line">{{ item }}</div>
				</div>
			</template>
			<el-tag size="small" type="info" effect="plain" class="collapse-tags__more">
				+{{ list.length - 1 }}
			</el-tag>
		</el-tooltip>
	</span>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-collapse-tags'
});

import { computed } from 'vue';

const props = defineProps({
	items: {
		type: Array as () => Array<string | number | null | undefined>,
		default: () => []
	},
	emptyText: {
		type: String,
		default: '—'
	}
});

const list = computed(() =>
	(props.items || [])
		.map(v => String(v ?? '').trim())
		.filter(Boolean)
);
</script>

<style lang="scss" scoped>
.collapse-tags {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	max-width: 100%;
}

.collapse-tags__main {
	max-width: 160px;
	overflow: hidden;
	text-overflow: ellipsis;
	vertical-align: middle;
}

.collapse-tags__more {
	cursor: default;
	flex-shrink: 0;
}

.text-muted {
	color: var(--el-text-color-placeholder);
}
</style>

<style lang="scss">
.collapse-tags-popper {
	max-width: 360px;

	.collapse-tags__all {
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-height: 240px;
		overflow: auto;
	}

	.collapse-tags__line {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 12px;
		line-height: 1.4;
		word-break: break-all;
	}
}
</style>
