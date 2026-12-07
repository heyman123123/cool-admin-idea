<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索团队名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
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
	name: 'ai-team'
});

import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import { useAiService, statusOptions } from '../index';
import AiStatusTag from '../components/status-tag.vue';

const { service } = useCool();

const Crud = useCrud({ service: useAiService('team') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '团队名称', prop: 'name', minWidth: 180 },
		{ label: '负责人ID', prop: 'leaderUserId', minWidth: 120 },
		{ label: '状态', prop: 'status', width: 110 },
		{ label: '备注', prop: 'remark', minWidth: 200, showOverflowTooltip: true },
		{ label: '创建时间', prop: 'createTime', minWidth: 170, sortable: 'custom' },
		{ type: 'op', width: 140, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '560px' },
	props: { labelWidth: '100px' },
	items: [
		{
			label: '团队名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 100 } }
		},
		{
			label: '负责人',
			prop: 'leaderUserId',
			component: {
				name: 'cl-select',
				props: {
					api: async () => {
						const list = await service.base.sys.user.list({});
						return (list || []).map((u: any) => ({ label: u.name, value: u.id }));
					}
				}
			}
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
