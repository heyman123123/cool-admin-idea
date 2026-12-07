<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索站点名称 / 标识" />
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
defineOptions({ name: 'cms-site' });

import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';

const { service } = useCool();
const api = (service as any).cms.site;

const langOptions = [
	{ label: '简体中文', value: 'zh-cn' },
	{ label: 'English', value: 'en' },
	{ label: '日本語', value: 'ja' }
];

const statusOptions = [
	{ label: '禁用', value: 0 },
	{ label: '启用', value: 1 }
];

const Table = useTable({
	columns: [
		{ type: 'selection' },
		{ label: '站点名称', prop: 'name', minWidth: 160 },
		{ label: '站点标识', prop: 'code', minWidth: 140 },
		{ label: '绑定域名', prop: 'domain', minWidth: 180 },
		{
			label: '默认语言',
			prop: 'defaultLang',
			dict: langOptions,
			width: 120
		},
		{ label: '主题', prop: 'theme', minWidth: 120 },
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
	dialog: { width: '640px' },
	items: [
		{
			label: '站点名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: '站点标识',
			prop: 'code',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: '绑定域名',
			prop: 'domain',
			component: { name: 'el-input' }
		},
		{
			label: 'Logo',
			prop: 'logo',
			component: { name: 'cl-upload', props: { limit: 1 } }
		},
		{
			label: '默认语言',
			prop: 'defaultLang',
			value: 'zh-cn',
			component: { name: 'cl-select', props: { options: langOptions } }
		},
		{
			label: '启用语言',
			prop: 'langs',
			component: {
				name: 'cl-select',
				props: { options: langOptions, multiple: true, clearable: true }
			}
		},
		{
			label: '主题模板',
			prop: 'theme',
			component: { name: 'el-input' }
		},
		{
			label: '站点SEO',
			prop: 'seo',
			component: {
				name: 'el-input',
				props: { type: 'textarea', rows: 3, placeholder: 'JSON，如 {"title":"xx"}' }
			}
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
			label: '备注',
			prop: 'remark',
			component: { name: 'el-input', props: { type: 'textarea', rows: 3 } }
		}
	],
	onSubmit(data, { next }) {
		const payload = { ...data };
		if (typeof payload.seo === 'string') {
			try {
				payload.seo = payload.seo ? JSON.parse(payload.seo) : null;
			} catch (e) {
				payload.seo = null;
			}
		}
		next(payload);
	}
});

const Crud = useCrud({ service: api });
</script>
