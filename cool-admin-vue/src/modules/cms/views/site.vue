<template>
	<cl-crud ref="Crud">
		<el-alert
			v-if="isEmpty"
			class="mb-3"
			type="warning"
			:closable="false"
			:title="$t('语言字典未配置，请到系统管理 → 字典管理维护 cms_lang')"
		/>
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key :placeholder="$t('搜索站点名称 / 标识')" />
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
import { t } from '/@/plugins/i18n';
import { useCmsLang } from '../hooks/use-cms-lang';

const { service } = useCool();
const api = (service as any).cms.site;

const { langOptions, isEmpty, fallbackOf } = useCmsLang();

const statusOptions = [
	{ label: t('禁用'), value: 0 },
	{ label: t('启用'), value: 1 }
];

const Table = useTable({
	columns: [
		{ type: 'selection' },
		{ label: t('站点名称'), prop: 'name', minWidth: 160 },
		{ label: t('站点标识'), prop: 'code', minWidth: 140 },
		{ label: t('绑定域名'), prop: 'domain', minWidth: 180 },
		{
			label: t('默认语言'),
			prop: 'defaultLang',
			// cl-table 列 dict 不接受 computed（内部 cloneDeep 会定格空数组），
			// 这里用 formatter 在渲染时实时查字典，字典刷新后自动跟随。
			formatter(_row: any, _col: any, val: any) {
				const hit = langOptions.value.find(o => o.value === String(val ?? ''));
				return hit ? hit.label : val ?? '';
			},
			width: 120
		},
		{ label: t('主题'), prop: 'theme', minWidth: 120 },
		{
			label: t('状态'),
			prop: 'status',
			dict: statusOptions,
			width: 100
		},
		{ label: t('排序'), prop: 'orderNum', width: 90, sortable: 'desc' },
		{ label: t('创建时间'), prop: 'createTime', minWidth: 170 },
		{ type: 'op', width: 160, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '640px' },
	items: [
		{
			label: t('站点名称'),
			prop: 'name',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: t('站点标识'),
			prop: 'code',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: t('绑定域名'),
			prop: 'domain',
			component: { name: 'el-input' }
		},
		{
			label: 'Logo',
			prop: 'logo',
			component: { name: 'cl-upload', props: { limit: 1 } }
		},
		{
			label: t('默认语言'),
			prop: 'defaultLang',
			value: 'zh-cn',
			component: { name: 'cl-select', props: { options: langOptions } }
		},
		{
			label: t('启用语言'),
			prop: 'langs',
			component: {
				name: 'cl-select',
				props: { options: langOptions, multiple: true, clearable: true }
			}
		},
		{
			label: t('主题模板'),
			prop: 'theme',
			component: { name: 'el-input' }
		},
		{
			label: t('站点SEO'),
			prop: 'seo',
			component: {
				name: 'el-input',
				props: {
					type: 'textarea',
					rows: 3,
					placeholder: t('JSON 格式的 SEO 配置')
				}
			}
		},
		{
			label: t('状态'),
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: statusOptions } }
		},
		{
			label: t('排序'),
			prop: 'orderNum',
			value: 1,
			component: { name: 'el-input-number', props: { min: 1 } }
		},
		{
			label: t('备注'),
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
		// 站点启用语言为空时兜底：优先站点默认语言，其次字典首项，最后 zh-cn（AC-4）
		if (!payload.langs || payload.langs.length === 0) {
			payload.langs = fallbackOf(payload.defaultLang ? [payload.defaultLang] : undefined);
		}
		next(payload);
	}
});

// cl-crud 首次挂载不会自动请求，必须显式 refresh，否则首屏列表为空（BUG-6）
const Crud = useCrud({ service: api }, app => {
	app.refresh();
});
</script>
