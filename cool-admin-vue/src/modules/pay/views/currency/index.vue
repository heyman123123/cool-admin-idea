<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索币种代码/名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />
	</cl-crud>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-currency' });

import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { payApi } from '../../service';
import { dictArray } from '../../utils';

const Crud = useCrud({ service: payApi.currency }, app => app.refresh());

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '币种代码', prop: 'code', width: 120 },
		{ label: '名称', prop: 'name', minWidth: 140 },
		{ label: '符号', prop: 'symbol', width: 90 },
		{ label: '小数位', prop: 'decimals', width: 100 },
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray({ 0: { label: '禁用', type: 'info' }, 1: { label: '启用', type: 'success' } }),
			dictColor: true
		},
		{ label: '备注', prop: 'remark', minWidth: 180, showOverflowTooltip: true },
		{ type: 'op', width: 140 }
	]
});

const Upsert = useUpsert({
	dialog: { width: '640px' },
	items: [
		{ prop: 'code', label: '币种代码', span: 12, required: true, component: { name: 'el-input' } },
		{ prop: 'name', label: '名称', span: 12, required: true, component: { name: 'el-input' } },
		{ prop: 'symbol', label: '符号', span: 12, component: { name: 'el-input' } },
		{
			prop: 'decimals',
			label: '小数位',
			span: 12,
			value: 2,
			component: { name: 'el-input-number', props: { min: 0, max: 8 } }
		},
		{
			prop: 'status',
			label: '状态',
			span: 12,
			value: 1,
			component: {
				name: 'el-radio-group',
				options: [
					{ label: '启用', value: 1 },
					{ label: '禁用', value: 0 }
				]
			}
		},
		{ prop: 'remark', label: '备注', span: 24, component: { name: 'el-input', props: { type: 'textarea', rows: 2 } } }
	]
});
</script>
