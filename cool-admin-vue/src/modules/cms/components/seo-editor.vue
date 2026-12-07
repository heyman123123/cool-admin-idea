<template>
	<div class="cms-seo-editor">
		<!-- 区块头 -->
		<div class="cse-head">
			<div class="cse-head__text">
				<span class="cse-head__title">搜索优化 SEO</span>
				<span class="cse-head__hint">留空则不写入该字段</span>
			</div>
			<el-button class="cse-add" size="small" plain type="primary" :disabled="disabled" @click="addCustom">
				+ 添加自定义项
			</el-button>
		</div>

		<!-- 预设项 -->
		<div class="cse-group">
			<div class="cse-group__label">预设项</div>

			<div class="cse-row">
				<div class="cse-key">标题 <em class="cse-key__en">title</em></div>
				<div class="cse-val">
					<el-input
						v-model="preset.title"
						size="default"
						placeholder="如「后台改版指南」"
						:disabled="disabled"
						clearable
						@input="emitChange"
					/>
				</div>
			</div>

			<div class="cse-row cse-row--top">
				<div class="cse-key">描述 <em class="cse-key__en">description</em></div>
				<div class="cse-val">
					<el-input
						v-model="preset.description"
						type="textarea"
						:rows="2"
						maxlength="160"
						show-word-limit
						placeholder="用于搜索结果与分享摘要"
						:disabled="disabled"
						@input="emitChange"
					/>
				</div>
			</div>

			<div class="cse-row cse-row--top">
				<div class="cse-key">关键词 <em class="cse-key__en">keywords</em></div>
				<div class="cse-val">
					<div class="cse-tags">
						<el-tag
							v-for="(kw, i) in preset.keywords"
							:key="kw + '-' + i"
							class="cse-tag"
							size="small"
							closable
							:disable-transitions="true"
							@close="removeKeyword(i)"
						>
							{{ kw }}
						</el-tag>
						<el-input
							v-model="keywordInput"
							class="cse-tag-input"
							size="small"
							placeholder="输入后回车添加"
							:disabled="disabled"
							@keydown.enter.prevent="addKeyword"
							@blur="addKeyword"
						/>
					</div>
				</div>
			</div>

			<div class="cse-row">
				<div class="cse-key">分享图 <em class="cse-key__en">og:image</em></div>
				<div class="cse-val">
					<el-input
						v-model="preset.ogImage"
						placeholder="分享卡片图片地址（URL）"
						:disabled="disabled"
						clearable
						@input="emitChange"
					/>
				</div>
			</div>

			<div class="cse-row">
				<div class="cse-key">规范链接 <em class="cse-key__en">canonical</em></div>
				<div class="cse-val">
					<el-input
						v-model="preset.canonical"
						placeholder="规范链接（URL）"
						:disabled="disabled"
						clearable
						@input="emitChange"
					/>
				</div>
			</div>
		</div>

		<!-- 自定义项 -->
		<div class="cse-group cse-group--custom">
			<div class="cse-group__label">
				自定义项
				<span class="cse-group__hint">预设之外的键值会自动保留在这里</span>
			</div>

			<div v-if="customs.length" class="cse-custom-list">
				<div v-for="(row, i) in customs" :key="i" class="cse-row cse-row--custom">
					<div class="cse-key cse-key--input">
						<el-input
							v-model="row.key"
							size="default"
							placeholder="键名，如 author"
							:disabled="disabled"
							@input="emitChange"
							@change="onCustomKeyChange(row)"
						/>
					</div>
					<div class="cse-val">
						<el-input
							v-model="row.value"
							size="default"
							placeholder="值"
							:disabled="disabled"
							:title="row.value"
							@input="emitChange"
						/>
					</div>
					<div class="cse-del">
						<el-button
							class="cse-del-btn"
							link
							type="danger"
							:disabled="disabled"
							aria-label="删除该自定义项"
							@click="removeCustom(i)"
						>
							删除
						</el-button>
					</div>
				</div>
			</div>
			<div v-else class="cse-empty">暂无自定义项</div>
		</div>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-seo-editor' });

import { reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';

const props = withDefaults(
	defineProps<{
		modelValue?: Record<string, any> | null | string;
		disabled?: boolean;
	}>(),
	{
		modelValue: null,
		disabled: false
	}
);

const emit = defineEmits<{
	'update:modelValue': [value: Record<string, any> | null];
}>();

/** 预设键集合（与后端 seo JSON 约定的标准键） */
const PRESET_KEYS = ['title', 'description', 'keywords', 'og:image', 'canonical'];

const preset = reactive({
	title: '',
	description: '',
	keywords: [] as string[],
	ogImage: '',
	canonical: ''
});

const keywordInput = ref('');
const customs = ref<{ key: string; value: string; prevKey: string }[]>([]);

/** 记录最近一次自身 emit 的序列化结果，用于跳过由自身触发的 watch 回流（避免输入框重建/光标跳动） */
let lastEmitted = '';

/** keywords 归一化：数组直接转字符串数组；逗号/中文逗号串按分隔符拆 */
function normalizeKeywords(v: any): string[] {
	if (Array.isArray(v)) {
		return v.map(x => String(x).trim()).filter(Boolean);
	}
	if (typeof v === 'string' && v.trim()) {
		return v
			.split(/[,，]/)
			.map(s => s.trim())
			.filter(Boolean);
	}
	return [];
}

/** 任意值转字符串（用于自定义行展示；数组按逗号连接，对象转 JSON） */
function toDisplay(v: any): string {
	if (v === null || v === undefined) return '';
	if (Array.isArray(v)) return v.map(x => String(x)).join(',');
	if (typeof v === 'object') {
		try {
			return JSON.stringify(v);
		} catch (e) {
			return String(v);
		}
	}
	return String(v);
}

/** 把外部对象载入本地状态（未知键全部落入自定义行，保证不丢字段） */
function loadFrom(val: any) {
	let obj: any = val;
	if (typeof obj === 'string') {
		const text = obj.trim();
		if (!text) obj = null;
		else {
			try {
				obj = JSON.parse(text);
			} catch (e) {
				obj = null;
			}
		}
	}
	if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
		obj = {};
	}

	preset.title = toDisplay(obj.title);
	preset.description = toDisplay(obj.description);
	preset.keywords = normalizeKeywords(obj.keywords);
	preset.ogImage = toDisplay(obj['og:image']);
	preset.canonical = toDisplay(obj.canonical);

	const rows: { key: string; value: string; prevKey: string }[] = [];
	for (const key of Object.keys(obj)) {
		if (PRESET_KEYS.includes(key)) continue;
		rows.push({ key, value: toDisplay(obj[key]), prevKey: key });
	}
	customs.value = rows;
}

watch(
	() => props.modelValue,
	val => {
		// 由自身 emit 引起的回流，跳过重建
		if (JSON.stringify(val ?? null) === lastEmitted) return;
		loadFrom(val);
	},
	{ immediate: true }
);

/** 组装对外对象：空值键省略；全空返回 null */
function buildValue(): Record<string, any> | null {
	const obj: Record<string, any> = {};

	const title = preset.title.trim();
	if (title) obj.title = title;

	const description = preset.description.trim();
	if (description) obj.description = description;

	if (preset.keywords.length) obj.keywords = [...preset.keywords];

	const ogImage = preset.ogImage.trim();
	if (ogImage) obj['og:image'] = ogImage;

	const canonical = preset.canonical.trim();
	if (canonical) obj.canonical = canonical;

	const seen = new Set<string>(PRESET_KEYS);
	for (const row of customs.value) {
		const key = row.key.trim();
		if (!key || seen.has(key)) continue;
		const value = row.value;
		if (value === '' || value === null || value === undefined) continue;
		seen.add(key);
		obj[key] = value;
	}

	return Object.keys(obj).length ? obj : null;
}

function emitChange() {
	const v = buildValue();
	lastEmitted = JSON.stringify(v ?? null);
	emit('update:modelValue', v);
}

function addKeyword() {
	const v = keywordInput.value.trim();
	keywordInput.value = '';
	if (!v) return;
	if (preset.keywords.includes(v)) return;
	preset.keywords.push(v);
	emitChange();
}

function removeKeyword(i: number) {
	preset.keywords.splice(i, 1);
	emitChange();
}

function addCustom() {
	customs.value.push({ key: '', value: '', prevKey: '' });
}

function removeCustom(i: number) {
	customs.value.splice(i, 1);
	emitChange();
}

/** 自定义键名校验：与预设键或其它自定义键重复时警告并回退 */
function onCustomKeyChange(row: { key: string; value: string; prevKey: string }) {
	const key = row.key.trim();
	if (!key) {
		row.prevKey = '';
		return;
	}
	if (PRESET_KEYS.includes(key)) {
		ElMessage.warning(`「${key}」是预设键，请直接在预设行填写`);
		row.key = row.prevKey;
		emitChange();
		return;
	}
	const duplicated = customs.value.some(r => r !== row && r.key.trim() === key);
	if (duplicated) {
		ElMessage.warning(`键「${key}」重复`);
		row.key = row.prevKey;
		emitChange();
		return;
	}
	row.prevKey = key;
	emitChange();
}

/** 供父级兜底读取当前对象 */
function getValue(): Record<string, any> | null {
	return buildValue();
}

defineExpose({ getValue });
</script>

<style lang="scss" scoped>
.cms-seo-editor {
	width: 100%;
	border: 1px solid var(--el-border-color-lighter);
	border-radius: 8px;
	background: var(--el-fill-color-blank);
	padding: 12px 14px 14px;

	:deep(.el-input__wrapper),
	:deep(.el-textarea__inner) {
		border-radius: 5px;
	}
}

.cse-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-bottom: 10px;
}

.cse-head__text {
	display: flex;
	align-items: baseline;
	gap: 10px;
	min-width: 0;
}

.cse-head__title {
	font-size: 13.5px;
	font-weight: 600;
	color: var(--el-text-color-primary);
}

.cse-head__hint {
	font-size: 12px;
	color: var(--el-text-color-secondary);
}

.cse-add {
	flex-shrink: 0;
}

.cse-group {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cse-group--custom {
	margin-top: 12px;
	padding-top: 12px;
	border-top: 1px dashed var(--el-border-color-lighter);
}

.cse-group__label {
	font-size: 12px;
	font-weight: 600;
	color: var(--el-text-color-regular);
	display: flex;
	align-items: baseline;
	gap: 8px;
}

.cse-group__hint {
	font-weight: 400;
	color: var(--el-text-color-placeholder);
}

.cse-custom-list {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cse-row {
	display: flex;
	align-items: center;
	gap: 10px;
}

.cse-row--top {
	align-items: flex-start;
}

.cse-key {
	flex: 0 0 180px;
	min-width: 0;
	font-size: 13px;
	color: var(--el-text-color-regular);
	line-height: 32px;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cse-row--top .cse-key {
	padding-top: 6px;
	line-height: 1.4;
}

.cse-key__en {
	font-style: normal;
	font-size: 11.5px;
	color: var(--el-text-color-placeholder);
	margin-left: 2px;
}

.cse-key--input {
	flex: 0 0 180px;
}

.cse-val {
	flex: 1 1 auto;
	min-width: 220px;
}

.cse-val :deep(.el-input),
.cse-val :deep(.el-textarea) {
	width: 100%;
}

.cse-tags {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
	padding: 3px 0;
	min-height: 32px;
}

.cse-tag {
	border-radius: 4px;
}

.cse-tag-input {
	width: 168px;
}

.cse-del {
	flex: 0 0 40px;
	display: flex;
	justify-content: center;
}

.cse-del-btn:focus-visible {
	outline: 2px solid var(--el-color-primary);
	outline-offset: 2px;
	border-radius: 4px;
}

.cse-empty {
	font-size: 12.5px;
	color: var(--el-text-color-placeholder);
	padding: 8px 2px;
}

@media (max-width: 720px) {
	.cse-row {
		flex-wrap: wrap;
	}
	.cse-key {
		flex-basis: 100%;
		line-height: 1.4;
	}
	.cse-val {
		min-width: 0;
	}
}
</style>
