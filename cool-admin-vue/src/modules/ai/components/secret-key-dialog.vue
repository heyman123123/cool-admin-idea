<template>
	<el-dialog
		:model-value="modelValue"
		:title="title"
		width="560px"
		:show-close="false"
		:close-on-click-modal="false"
		:close-on-press-escape="false"
		class="ai-secret-dialog"
		append-to-body
		@update:model-value="onVisible"
	>
		<el-alert type="warning" :closable="false" show-icon class="ai-secret-dialog__alert">
			<template #title>仅此一次，请立即保存</template>
			<div class="ai-secret-dialog__alert-desc">
				关闭后将无法再次查看完整 Key，遗失只能重新生成（旧 Key 会立即失效）。
			</div>
		</el-alert>

		<div class="ai-secret-dialog__label">{{ tip || '完整 API Key' }}</div>
		<div class="ai-secret-dialog__key">
			<span class="ai-secret-dialog__key-text">{{ plainKey || '—' }}</span>
			<el-button type="primary" plain size="small" :icon="DocumentCopy" aria-label="复制 Key" @click="copy">
				复制
			</el-button>
		</div>

		<el-checkbox v-model="saved" class="ai-secret-dialog__confirm">
			我已妥善保存该 Key
		</el-checkbox>

		<template #footer>
			<el-button type="primary" :disabled="!canClose" @click="close">完成</el-button>
		</template>
	</el-dialog>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-secret-key-dialog'
});

import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { DocumentCopy } from '@element-plus/icons-vue';

const props = withDefaults(
	defineProps<{
		modelValue: boolean;
		plainKey: string;
		title?: string;
		tip?: string;
	}>(),
	{
		title: '生成成功',
		tip: ''
	}
);

const emit = defineEmits<{
	(e: 'update:modelValue', v: boolean): void;
}>();

const saved = ref(false);
const copied = ref(false);

const canClose = computed(() => saved.value || copied.value);

watch(
	() => props.modelValue,
	v => {
		if (v) {
			saved.value = false;
			copied.value = false;
		}
	}
);

async function copy() {
	try {
		if (navigator.clipboard && window.isSecureContext) {
			await navigator.clipboard.writeText(props.plainKey);
		} else {
			const el = document.createElement('textarea');
			el.value = props.plainKey;
			el.style.position = 'fixed';
			el.style.opacity = '0';
			document.body.appendChild(el);
			el.select();
			document.execCommand('copy');
			document.body.removeChild(el);
		}
		copied.value = true;
		ElMessage.success('已复制到剪贴板');
	} catch {
		ElMessage.error('复制失败，请手动选择文本复制');
	}
}

function onVisible(v: boolean) {
	if (!v && !canClose.value) return;
	emit('update:modelValue', v);
}

function close() {
	if (!canClose.value) return;
	emit('update:modelValue', false);
}
</script>

<style lang="scss" scoped>
.ai-secret-dialog {
	&__alert {
		margin-bottom: 16px;
	}

	&__alert-desc {
		font-size: 12px;
		line-height: 1.5;
		margin-top: 2px;
	}

	&__label {
		font-size: 13px;
		color: var(--el-text-color-secondary);
		margin-bottom: 8px;
	}

	&__key {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border-radius: 6px;
		background: var(--el-fill-color-light);
		border: 1px solid var(--el-border-color-light);
	}

	&__key-text {
		flex: 1;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 13px;
		word-break: break-all;
		color: var(--el-text-color-primary);
		line-height: 1.5;
	}

	&__confirm {
		margin-top: 16px;
	}
}
</style>
