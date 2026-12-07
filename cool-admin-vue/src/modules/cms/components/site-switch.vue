<template>
	<div class="cms-site-switch">
		<span class="label">当前站点</span>
		<el-select
			v-model="model"
			placeholder="请选择站点"
			style="width: 220px"
			@change="onChange"
		>
			<el-option
				v-for="item in sites"
				:key="item.id"
				:label="item.name"
				:value="item.id"
			/>
		</el-select>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-site-switch' });

import { onMounted, computed } from 'vue';
import { useCmsSite } from '../hooks/use-cms-site';

const { sites, currentId, load } = useCmsSite();

const model = computed<any>({
	get: () => currentId.value ?? '',
	set: v => {
		currentId.value = v === '' || v === null ? null : Number(v);
	}
});

const emit = defineEmits(['change']);

function onChange(id: number) {
	emit('change', id);
}

onMounted(async () => {
	await load();
});
</script>

<style lang="scss" scoped>
.cms-site-switch {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	margin-bottom: 12px;
	.label {
		color: var(--el-text-color-regular);
		font-size: 13px;
	}
}
</style>
