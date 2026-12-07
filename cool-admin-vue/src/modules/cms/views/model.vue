<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索模型名称 / 编码" />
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
defineOptions({ name: 'cms-model' });

import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';

const { service } = useCool();
const api = (service as any).cms.model;

const statusOptions = [
	{ label: '禁用', value: 0 },
	{ label: '启用', value: 1 }
];

const Table = useTable({
	columns: [
		{ type: 'selection' },
		{ label: '模型名称', prop: 'name', minWidth: 160 },
		{ label: '模型编码', prop: 'code', minWidth: 140 },
		{ label: '表名', prop: 'tableName', minWidth: 140 },
		{
			label: '状态',
			prop: 'status',
			dict: statusOptions,
			width: 100
		},
		{ label: '排序', prop: 'orderNum', width: 90, sortable: 'desc' },
		{ label: '创建时间', prop: 'createTime', minWidth: 170 },
		{ type: 'op', width: 160, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '680px' },
	items: [
		{
			label: '模型名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: '模型编码',
			prop: 'code',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: '表名',
			prop: 'tableName',
			component: { name: 'el-input', props: { placeholder: '可选，如 cms_ext_news' } }
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: statusOptions } }
		},
		{
			label: '排序',
			prop: 'orderNum',
			value: 1,
			component: { name: 'el-input-number', props: { min: 1 } }
		},
		{
			label: '字段定义',
			prop: 'fields',
			required: true,
			component: {
				name: 'el-input',
				props: {
					type: 'textarea',
					rows: 8,
					placeholder:
						'JSON 数组，如 [{"key":"author","label":"作者","type":"text"}]'
				}
			}
		}
	],
	onSubmit(data, { next }) {
		const payload = { ...data };
		if (typeof payload.fields === 'string') {
			try {
				payload.fields = JSON.parse(payload.fields);
			} catch (e) {
				payload.fields = [];
			}
		}
		next(payload);
	}
});

const Crud = useCrud({ service: api });
</script>
