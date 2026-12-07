<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索模型名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-capability="{ scope }">
					<el-tag size="small" effect="plain">{{ capabilityLabel(scope.row.capability) }}</el-tag>
				</template>
				<template #column-isPublic="{ scope }">
					<ai-status-tag :value="scope.row.isPublic" :options="yesNoOptions" />
				</template>
				<template #column-status="{ scope }">
					<ai-status-tag :value="scope.row.status" :options="statusOptions" />
				</template>
			</cl-table>
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />
	</cl-crud>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-model'
});

import { ElMessage } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useAiService, fetchAiList, capabilityOptions, statusOptions, yesNoOptions } from '../index';
import AiStatusTag from '../components/status-tag.vue';

function capabilityLabel(v: string) {
	return capabilityOptions.find(o => o.value === v)?.label || v || '—';
}

const Crud = useCrud({ service: useAiService('model') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '模型名称', prop: 'name', minWidth: 200 },
		{ label: '能力', prop: 'capability', minWidth: 120 },
		{ label: '是否开放', prop: 'isPublic', width: 120 },
		{ label: '状态', prop: 'status', width: 110 },
		{ label: '备注', prop: 'remark', minWidth: 180, showOverflowTooltip: true },
		{ label: '创建时间', prop: 'createTime', minWidth: 170, sortable: 'custom' },
		{ type: 'op', width: 140, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '560px' },
	props: { labelWidth: '100px' },
	async onSubmit(data: any, { next, done }: any) {
		// 模型名唯一校验（前端先拦一次，后端仍会二次校验）
		try {
			const list = await fetchAiList('model');
			const dup = (list || []).find((m: any) => m.name === data.name && m.id !== data.id);
			if (dup) {
				ElMessage.error('模型名称已存在，请更换');
				done();
				return;
			}
		} catch {
			// 校验接口失败时不阻塞提交，交由后端约束
		}
		next(data);
	},
	items: [
		{
			label: '模型名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 100, placeholder: '如 deepseek-chat' } }
		},
		{
			label: '能力',
			prop: 'capability',
			required: true,
			value: 'chat',
			component: { name: 'cl-select', props: { options: capabilityOptions } }
		},
		{
			label: '是否开放',
			prop: 'isPublic',
			value: 1,
			component: { name: 'cl-select', props: { options: yesNoOptions } }
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: statusOptions } }
		},
		{
			label: '备注',
			prop: 'remark',
			component: { name: 'el-input', props: { type: 'textarea', rows: 3, maxlength: 255 } }
		}
	]
});
</script>
