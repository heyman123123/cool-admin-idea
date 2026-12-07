<template>
	<div class="cms-field-editor" :class="{ 'is-disabled': disabled }">
		<el-alert
			v-if="parseError"
			class="cfe-alert"
			type="error"
			:closable="false"
			show-icon
			title="字段定义解析失败，请重新录入"
			:description="parseError"
		/>

		<div v-if="rows.length" class="cfe-list">
			<div
				v-for="(row, i) in rows"
				:key="i"
				class="cfe-row"
				:class="{ 'is-error': !!rowErrors[i] }"
			>
				<div class="cfe-row__bar">
					<span class="cfe-row__index">#{{
						i + 1
					}}</span>
					<el-button
						class="cfe-row__del"
						text
						type="danger"
						size="small"
						:disabled="disabled"
						@click="removeRow(i)"
					>
						删除
					</el-button>
				</div>

				<div class="cfe-grid">
					<div class="cfe-cell">
						<span class="cfe-cell__label">
							字段 key<span class="cfe-cell__req">*</span>
						</span>
						<el-input
							v-model="row.key"
							size="small"
							placeholder="如 author"
							:disabled="disabled"
							:class="{ 'cfe-input--error': rowErrors[i]?.key }"
							@input="emitChange"
						/>
						<span v-if="rowErrors[i]?.key" class="cfe-cell__err">
							{{ rowErrors[i].key }}
						</span>
					</div>

					<div class="cfe-cell">
						<span class="cfe-cell__label">
							字段名称<span class="cfe-cell__req">*</span>
						</span>
						<el-input
							v-model="row.label"
							size="small"
							placeholder="如 作者"
							:disabled="disabled"
							:class="{ 'cfe-input--error': rowErrors[i]?.label }"
							@input="emitChange"
						/>
						<span v-if="rowErrors[i]?.label" class="cfe-cell__err">
							{{ rowErrors[i].label }}
						</span>
					</div>

					<div class="cfe-cell cfe-cell--type">
						<span class="cfe-cell__label">类型</span>
						<el-select
							v-model="row.type"
							size="small"
							:disabled="disabled"
							:class="{ 'cfe-input--error': rowErrors[i]?.type }"
							@change="onTypeChange(row)"
						>
							<el-option
								v-for="opt in typeOptions"
								:key="opt.value"
								:label="opt.label"
								:value="opt.value"
							/>
						</el-select>
						<span v-if="rowErrors[i]?.type" class="cfe-cell__err">
							{{ rowErrors[i].type }}
						</span>
					</div>

					<div class="cfe-cell cfe-cell--req">
						<span class="cfe-cell__label">必填</span>
						<el-switch
							v-model="row.required"
							:disabled="disabled"
							@change="emitChange"
						/>
					</div>
				</div>

				<div v-if="isOptionType(row.type)" class="cfe-options">
					<span class="cfe-cell__label">选项（英文逗号分隔）</span>
					<el-input
						size="small"
						placeholder="如 男,女"
						:disabled="disabled"
						:model-value="optionsText(row)"
						@update:model-value="(v: string) => setOptionsText(row, v)"
					/>
				</div>
			</div>
		</div>

		<div v-else class="cfe-empty">暂无字段，点击下方按钮新增</div>

		<el-button
			class="cfe-add"
			size="small"
			type="primary"
			plain
			:disabled="disabled"
			@click="addRow"
		>
			+ 新增字段
		</el-button>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-field-editor' });

import { computed, ref, watch } from 'vue';
import {
	CMS_FIELD_OPTION_TYPES,
	CMS_FIELD_TYPE_OPTIONS
} from '../constants';

const props = withDefaults(
	defineProps<{
		modelValue?: any;
		disabled?: boolean;
	}>(),
	{
		modelValue: () => [],
		disabled: false
	}
);

const emit = defineEmits<{
	'update:modelValue': [rows: any[]];
}>();

const rows = ref<any[]>([]);
const parseError = ref('');

/** 把后端/历史数据归一化为行数组（兼容 JSON 字符串） */
function normalize(val: any): any[] {
	parseError.value = '';
	let list: any = val;
	if (typeof list === 'string') {
		const text = list.trim();
		if (!text) return [];
		try {
			list = JSON.parse(text);
		} catch (e: any) {
			parseError.value = '原始内容不是合法的 JSON 数组：' + (e?.message || e);
			return [];
		}
	}
	if (!Array.isArray(list)) return [];
	return list.map(item => normalizeRow(item));
}

function normalizeRow(raw: any): any {
	const row: any =
		raw && typeof raw === 'object' ? { ...raw } : { key: '', label: '' };
	if (!row.type) row.type = 'text';
	row.required = !!row.required;
	row.options = normalizeOptions(row.options);
	return row;
}

function normalizeOptions(v: any): string[] {
	if (Array.isArray(v)) {
		return v.map(x => String(x)).filter(x => x !== '');
	}
	if (typeof v === 'string' && v.trim()) {
		return v
			.split(/[,，]/)
			.map(s => s.trim())
			.filter(Boolean);
	}
	return [];
}

watch(
	() => props.modelValue,
	val => {
		rows.value = normalize(val);
	},
	{ immediate: true }
);

/** 提交给父级：清理 options、剔除空行之外的字段 */
function buildOutput(): any[] {
	return rows.value.map(row => {
		const out: any = { ...row };
		if (CMS_FIELD_OPTION_TYPES.includes(out.type)) {
			out.options = normalizeOptions(out.options);
		} else {
			delete out.options;
		}
		return out;
	});
}

function emitChange() {
	emit('update:modelValue', buildOutput());
}

function addRow() {
	rows.value.push({ key: '', label: '', type: 'text', required: false, options: [] });
	emitChange();
}

function removeRow(i: number) {
	rows.value.splice(i, 1);
	emitChange();
}

function onTypeChange(row: any) {
	if (CMS_FIELD_OPTION_TYPES.includes(row.type)) {
		row.options = normalizeOptions(row.options);
	} else {
		row.options = [];
	}
	emitChange();
}

function isOptionType(type: string) {
	return CMS_FIELD_OPTION_TYPES.includes(type);
}

function optionsText(row: any): string {
	return normalizeOptions(row.options).join(',');
}

function setOptionsText(row: any, text: string) {
	row.options = normalizeOptions(text);
	emitChange();
}

/** 类型下拉：内置类型 + 行上出现的未知类型（避免历史数据被清空显示） */
const typeOptions = computed(() => {
	const list: { label: string; value: string }[] = CMS_FIELD_TYPE_OPTIONS.map(o => ({
		label: o.label,
		value: o.value
	}));
	rows.value.forEach(r => {
		if (r.type && !list.some(o => o.value === r.type)) {
			list.push({ label: `未知（${r.type}）`, value: r.type });
		}
	});
	return list;
});

/** 行级校验：返回 { 行索引: { 字段: 错误文案 } } */
const rowErrors = computed<Record<number, Record<string, string>>>(() => {
	const map: Record<number, Record<string, string>> = {};
	const seen: Record<string, number> = {};
	const validTypes = CMS_FIELD_TYPE_OPTIONS.map(o => o.value as string);

	rows.value.forEach((row, i) => {
		const e: Record<string, string> = {};
		const key = String(row.key ?? '').trim();
		const label = String(row.label ?? '').trim();

		if (!key) {
			e.key = '请填写 key';
		} else if (seen[key] !== undefined) {
			e.key = `key 与第 ${seen[key] + 1} 行重复`;
		} else {
			seen[key] = i;
		}

		if (!label) e.label = '请填写名称';

		if (!row.type) {
			e.type = '请选择类型';
		} else if (!validTypes.includes(row.type)) {
			e.type = '不支持的字段类型';
		}

		if (Object.keys(e).length) map[i] = e;
	});

	return map;
});

const invalid = computed(
	() => Object.keys(rowErrors.value).length > 0 || !!parseError.value
);

/** 供父级主动校验：返回 { valid, message } */
function validate() {
	if (parseError.value) {
		return { valid: false, message: parseError.value };
	}
	const errs = rowErrors.value;
	const first = Object.keys(errs)[0];
	if (first !== undefined) {
		const row = errs[Number(first)];
		const msg = row.key || row.label || row.type || '字段定义不合法';
		return { valid: false, message: `第 ${Number(first) + 1} 个字段：${msg}` };
	}
	return { valid: true, message: '' };
}

/** 读取当前规范化后的字段数组（父级可据此兜底提交） */
function getValue(): any[] {
	return buildOutput();
}

defineExpose({ invalid, rows, validate, getValue });
</script>

<style lang="scss" scoped>
.cms-field-editor {
	width: 100%;

	.cfe-alert {
		margin-bottom: 8px;
	}

	.cfe-list {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.cfe-row {
		border: 1px solid var(--el-border-color-lighter);
		border-radius: 6px;
		padding: 8px 10px 10px;
		background: var(--el-fill-color-blank);
		transition: border-color 0.2s;

		&.is-error {
			border-color: var(--el-color-danger-light-5);
		}
	}

	.cfe-row__bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 6px;
	}

	.cfe-row__index {
		font-size: 12px;
		color: var(--el-text-color-secondary);
	}

	.cfe-grid {
		display: grid;
		grid-template-columns: 1fr 1fr 130px 64px;
		gap: 8px 10px;
		align-items: start;
	}

	.cfe-cell {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}

	.cfe-cell--req {
		align-items: flex-start;
	}

	.cfe-cell__label {
		font-size: 12px;
		line-height: 1.2;
		color: var(--el-text-color-regular);
	}

	.cfe-cell__req {
		color: var(--el-color-danger);
		margin-left: 2px;
	}

	.cfe-cell__err {
		font-size: 12px;
		line-height: 1.2;
		color: var(--el-color-danger);
	}

	.cfe-input--error :deep(.el-input__wrapper),
	.cfe-input--error :deep(.el-select__wrapper) {
		box-shadow: 0 0 0 1px var(--el-color-danger) inset;
	}

	.cfe-options {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-top: 8px;
	}

	.cfe-empty {
		padding: 16px;
		text-align: center;
		font-size: 13px;
		color: var(--el-text-color-secondary);
		border: 1px dashed var(--el-border-color);
		border-radius: 6px;
	}

	.cfe-add {
		margin-top: 10px;
	}
}
</style>
