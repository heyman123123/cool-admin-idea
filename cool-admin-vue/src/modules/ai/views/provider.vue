<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索厂商名称、标识" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-protocol="{ scope }">
					<ai-status-tag :value="scope.row.protocol" :options="protocolTagOptions" />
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
	name: 'ai-provider'
});

import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useAiService, protocolOptions, statusOptions, type AiStatusOption } from '../index';
import AiStatusTag from '../components/status-tag.vue';

const protocolTagOptions: AiStatusOption[] = protocolOptions.map(p => ({
	label: p.label,
	value: p.value,
	type: p.value === 'openai' ? 'success' : p.value === 'azure' ? 'warning' : 'info'
}));

const Crud = useCrud({ service: useAiService('provider') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '厂商名称', prop: 'name', minWidth: 160 },
		{ label: '唯一标识', prop: 'code', minWidth: 140 },
		{ label: '协议', prop: 'protocol', minWidth: 120 },
		{ label: '状态', prop: 'status', width: 110 },
		{ label: '备注', prop: 'remark', minWidth: 180, showOverflowTooltip: true },
		{ label: '创建时间', prop: 'createTime', minWidth: 170, sortable: 'custom' },
		{ type: 'op', width: 140, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '560px' },
	props: { labelWidth: '100px' },
	items: [
		{
			label: '厂商名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 100, placeholder: '如 DeepSeek' } }
		},
		{
			label: '唯一标识',
			prop: 'code',
			required: true,
			component: { name: 'el-input', props: { maxlength: 50, placeholder: '如 deepseek' } }
		},
		{
			label: '协议',
			prop: 'protocol',
			value: 'openai',
			component: { name: 'cl-select', props: { options: protocolOptions } }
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
