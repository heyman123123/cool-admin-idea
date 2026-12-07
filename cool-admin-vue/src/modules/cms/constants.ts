/**
 * CMS 内容模块常量
 *
 * 注意：CMS_FIELD_TYPE_OPTIONS 是后端 cool-admin-midway/src/modules/cms/service/model.ts
 * 中 CMS_FIELD_TYPES 的镜像（value 与后端逐字一致）。后端 validateFields 是唯一的校验权威，
 * 本常量仅用于前端下拉展示与行级阻断；修改字段类型时必须同步后端，否则后端会拒绝保存。
 */
export const CMS_FIELD_TYPE_OPTIONS = [
	{ label: '单行文本', value: 'text' },
	{ label: '多行文本', value: 'textarea' },
	{ label: '富文本', value: 'richtext' },
	{ label: '数字', value: 'number' },
	{ label: '下拉选择', value: 'select' },
	{ label: '单选', value: 'radio' },
	{ label: '多选', value: 'checkbox' },
	{ label: '日期', value: 'date' },
	{ label: '图片', value: 'image' },
	{ label: '文件', value: 'file' },
	{ label: '开关', value: 'switch' }
] as const;

/** 支持的字段类型 value 联合（与后端 CMS_FIELD_TYPES 对应） */
export type CmsFieldType = (typeof CMS_FIELD_TYPE_OPTIONS)[number]['value'];

/** 需要配置选项的类型 */
export const CMS_FIELD_OPTION_TYPES: string[] = ['select', 'radio', 'checkbox'];
