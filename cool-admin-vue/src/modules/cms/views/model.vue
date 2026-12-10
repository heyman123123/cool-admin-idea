<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key :placeholder="$t('搜索模型名称 / 编码')" />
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

import { ElMessage } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import { t } from '/@/plugins/i18n';
import fieldEditor from '../components/field-editor.vue';
import { CMS_FIELD_OPTION_TYPES, CMS_FIELD_TYPE_OPTIONS } from '../constants';

const { service } = useCool();
const api = (service as any).cms.model;

/**
 * 字段定义行级校验（前端兜底拦截，唯一校验权威仍是后端 validateFields）
 * 返回错误文案；通过返回空字符串
 */
function validateFieldRows(list: any[]): string {
	const validTypes = CMS_FIELD_TYPE_OPTIONS.map(o => o.value as string);
	const seen: Record<string, number> = {};
	for (let i = 0; i < list.length; i++) {
		const row = list[i] || {};
		const key = String(row.key ?? '').trim();
		const label = String(row.label ?? '').trim();
		if (!key) return t('第 {n} 个字段未填写 key', { n: String(i + 1) });
		if (!label)
			return t('第 {n} 个字段（{key}）未填写名称', {
				n: String(i + 1),
				key
			});
		if (seen[key] !== undefined) {
			return t('字段 key「{key}」重复（第 {a} 行与第 {b} 行）', {
				key,
				a: String(seen[key] + 1),
				b: String(i + 1)
			});
		}
		seen[key] = i;
		if (!row.type || !validTypes.includes(row.type)) {
			return t('第 {n} 个字段（{key}）类型不合法：{type}', {
				n: String(i + 1),
				key,
				type: row.type || t('空')
			});
		}
	}
	return '';
}

/** 规范化提交值：非选项类型移除 options，保持数据干净 */
function normalizeFields(list: any[]): any[] {
	return list.map(row => {
		const out: any = { ...row };
		if (CMS_FIELD_OPTION_TYPES.includes(out.type)) {
			out.options = Array.isArray(out.options)
				? out.options
				: String(out.options ?? '')
						.split(/[,，]/)
						.map((s: string) => s.trim())
						.filter(Boolean);
		} else {
			delete out.options;
		}
		return out;
	});
}

const statusOptions = [
	{ label: t('禁用'), value: 0 },
	{ label: t('启用'), value: 1 }
];

const Table = useTable({
	columns: [
		{ type: 'selection' },
		{ label: t('模型名称'), prop: 'name', minWidth: 160 },
		{ label: t('模型编码'), prop: 'code', minWidth: 140 },
		{ label: t('表名'), prop: 'tableName', minWidth: 140 },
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
	dialog: { width: '680px' },
	items: [
		{
			label: t('模型名称'),
			prop: 'name',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: t('模型编码'),
			prop: 'code',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: t('表名'),
			prop: 'tableName',
			component: {
				name: 'el-input',
				props: { placeholder: t('可选，如 cms_ext_news') }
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
			label: t('字段定义'),
			prop: 'fields',
			// 通过 useUpsert 的 vm 机制全局注册 cms-field-editor，
			// 渲染时自动绑定 modelValue/onUpdate:modelValue，form.fields 实时为数组
			component: {
				name: 'cms-field-editor',
				vm: fieldEditor
			}
		}
	],
	onSubmit(data, { next }) {
		const payload = { ...data };

		// 兜底：若仍是历史 JSON 字符串则解析；解析失败必须报错阻断（不再静默清空）
		if (typeof payload.fields === 'string') {
			const text = payload.fields.trim();
			if (!text) {
				payload.fields = [];
			} else {
				try {
					payload.fields = JSON.parse(text);
				} catch (e) {
					ElMessage.error(t('字段定义不是合法的 JSON 数组，请修正后再保存'));
					return;
				}
			}
		}

		if (payload.fields === null || payload.fields === undefined) {
			payload.fields = [];
		}
		if (!Array.isArray(payload.fields)) {
			ElMessage.error(t('字段定义必须是数组'));
			return;
		}

		const err = validateFieldRows(payload.fields);
		if (err) {
			ElMessage.error(err);
			return;
		}

		payload.fields = normalizeFields(payload.fields);
		next(payload);
	}
});

// cl-crud 首次挂载不会自动请求，必须显式 refresh，否则首屏列表为空（BUG-6）
const Crud = useCrud({ service: api }, app => {
	app.refresh();
});
</script>
