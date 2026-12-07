import { type ModuleConfig } from '/@/cool';

export default (): ModuleConfig => {
	return {
		enable: true,
		components: [() => import('./components/tinymce.vue')],

		label: 'TinyMCE 编辑器',
		description: '基于 tinymce 封装的富文本编辑器，支持源码编辑与文件空间选图',
		author: '小灰熊',
		version: '1.0.1',
		updateTime: '2024-12-07',
		demo: [
			{
				name: '基础用法',
				component: () => import('./demo/base.vue')
			}
		],
		doc: 'https://cool-js.com/plugin/59'
	};
};
