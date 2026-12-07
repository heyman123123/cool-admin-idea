<template>
	<div class="cl-editor-tinymce" :class="{ disabled: disabled || preview }">
		<editor v-model="value" :init="init" :disabled="disabled || preview" />

		<!-- 文件空间：zIndex 需 ≥ tinymce 弹层 3000，见官方说明 -->
		<cl-upload-space
			v-if="isSpace"
			:ref="setRefs('upload')"
			:accept="accept"
			:show-btn="false"
			:limit="1"
			:multiple="false"
			:z-index="3100"
			@confirm="onFileConfirm"
		/>
	</div>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'cl-editor-tinymce'
});

import { computed, onBeforeMount, onBeforeUnmount, ref, type PropType } from 'vue';
import { useDark } from '@vueuse/core';
import { useCool } from '/@/cool';
import { isArray } from 'lodash-es';

import tinymce from 'tinymce/tinymce';
import Editor from '@tinymce/tinymce-vue';

import 'tinymce/themes/silver/theme';
import 'tinymce/icons/default/icons';
import 'tinymce/models/dom';

import 'tinymce/plugins/advlist';
import 'tinymce/plugins/anchor';
import 'tinymce/plugins/autolink';
import 'tinymce/plugins/autosave';
import 'tinymce/plugins/charmap';
import 'tinymce/plugins/code';
import 'tinymce/plugins/codesample';
import 'tinymce/plugins/directionality';
import 'tinymce/plugins/fullscreen';
import 'tinymce/plugins/image';
import 'tinymce/plugins/insertdatetime';
import 'tinymce/plugins/link';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/media';
import 'tinymce/plugins/nonbreaking';
import 'tinymce/plugins/pagebreak';
import 'tinymce/plugins/preview';
import 'tinymce/plugins/quickbars';
import 'tinymce/plugins/save';
import 'tinymce/plugins/searchreplace';
import 'tinymce/plugins/table';
import 'tinymce/plugins/visualblocks';
import 'tinymce/plugins/visualchars';
import 'tinymce/plugins/wordcount';

const props = defineProps({
	modelValue: String,
	placeholder: {
		type: String,
		default: '请输入内容'
	},
	// 模式
	mode: {
		type: String as PropType<'default' | 'simple'>,
		default: 'default'
	},
	// 高度
	height: {
		type: [String, Number],
		default: 500
	},
	// 禁用
	disabled: Boolean,
	// 是否预览模式
	preview: Boolean,
	// 是否使用文件空间
	isSpace: {
		type: Boolean,
		default: true
	}
});

const emit = defineEmits(['update:modelValue', 'change', 'focus', 'blur']);

const { refs, setRefs } = useCool();
const isDark = useDark();
const accept = ref('image/*');

let uploadCallback: ((url: string, meta?: Record<string, string>) => void) | null = null;

// Vite public 目录资源以 / 为根，不要写成 /public/...
const asset = (path: string) => `/tinymce/${path}`;

const value = computed({
	get() {
		return props.modelValue || '';
	},
	set(val) {
		emit('update:modelValue', val);
		emit('change', val);
	}
});

const init = computed(() => {
	const dark = isDark.value;
	const simple = props.mode === 'simple';

	return {
		language_url: asset('langs/zh-Hans.js'),
		language: 'zh-Hans',
		skin_url: asset(`skins/ui/${dark ? 'oxide-dark' : 'oxide'}`),
		content_css: asset(`skins/content/${dark ? 'dark' : 'default'}/content.css`),
		convert_urls: false,
		placeholder: props.placeholder,
		height: props.height,
		plugins:
			'advlist anchor autolink autosave charmap code codesample directionality fullscreen image insertdatetime link lists media nonbreaking pagebreak preview quickbars save searchreplace table wordcount',
		toolbar: simple
			? 'undo redo | bold italic underline | link image | code'
			: 'code undo redo removeformat | fontfamily fontsize blocks | bold italic underline strikethrough | forecolor backcolor | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent blockquote link unlink table image media fullscreen | preview',
		toolbar_mode: 'sliding',
		quickbars_insert_toolbar: 'link image media quicktable',
		promotion: false,
		statusbar: !simple,
		menubar: simple ? false : 'edit insert view format table tools',
		extended_valid_elements: 'pre[*],script[*],style[*],link[*]',
		valid_children:
			'+body[style|script],pre[script|div|p|br|span|img|style|h1|h2|h3|h4|h5],*[*]',
		valid_elements: '*[*]',
		draggable_modal: true,
		branding: false,
		font_size_input_default_unit: 'px',
		image_advtab: true,
		file_picker_types: 'image media',
		file_picker_callback: (callback: any, _value: string, meta: { filetype?: string }) => {
			if (!props.isSpace) {
				return;
			}
			uploadCallback = callback;
			setAccept(meta.filetype || 'image');
			refs.upload?.open();
		},
		setup(editor: any) {
			editor.on('focus', () => emit('focus', editor));
			editor.on('blur', () => emit('blur', editor));
		},
		mobile: {
			menubar: true,
			toolbar_mode: 'sliding'
		}
	};
});

function setAccept(type: string) {
	switch (type) {
		case 'media':
			accept.value = 'video/*';
			break;
		case 'file':
			accept.value = '*';
			break;
		default:
			accept.value = 'image/*';
	}
}

function onFileConfirm(files: any) {
	const list = isArray(files) ? files : [files];
	const file = list[0];
	if (file?.url && uploadCallback) {
		uploadCallback(file.url, { text: file.name, alt: file.name, title: file.name });
	}
	uploadCallback = null;
}

onBeforeMount(() => {
	tinymce.init({});
});

onBeforeUnmount(() => {
	tinymce.remove();
});
</script>

<style lang="scss" scoped>
.cl-editor-tinymce {
	box-sizing: border-box;
	line-height: normal;

	:deep(.tox-tinymce) {
		border-color: var(--el-border-color);
		border-width: 1px;
	}

	&.disabled {
		:deep(.tox-edit-area__iframe) {
			background-color: var(--el-disabled-bg-color);
		}
	}
}
</style>
