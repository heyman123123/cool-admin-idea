<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索模型名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-strategy="{ scope }">
					<el-tag size="small" effect="plain">{{ strategyLabel(scope.row.strategy) }}</el-tag>
				</template>
				<template #column-failover="{ scope }">
					<ai-status-tag :value="scope.row.failover" :options="yesNoOptions" />
				</template>
				<template #column-channels="{ scope }">
					<span class="text-muted">{{ channelCount(scope.row.channels) }} 个渠道</span>
				</template>
				<template #column-status="{ scope }">
					<ai-status-tag :value="scope.row.status" :options="statusOptions" />
				</template>
			</cl-table>
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />
	</cl-crud>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-route'
});

import { ElMessage, ElMessageBox } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import {
	useAiService,
	fetchAiList,
	strategyOptions,
	statusOptions,
	yesNoOptions,
	parseJson
} from '../index';
import AiStatusTag from '../components/status-tag.vue';

const { service } = useCool();

function strategyLabel(v: string) {
	return strategyOptions.find(o => o.value === v)?.label || v || '—';
}

function channelCount(val: any) {
	return parseJson(val, []).length;
}

async function modelOptions() {
	const list = await fetchAiList('model');
	return (list || []).map((m: any) => ({ label: m.name, value: m.name }));
}

// 路由预览
function onPreview(row: any) {
	service
		.request({ url: '/admin/ai/route/preview', method: 'POST', data: { modelName: row.modelName } })
		.then((res: any) => {
			const channel = res?.channel;
			ElMessageBox.alert(
				channel
					? `命中渠道：${channel.name || channel.id}\n选路策略：${strategyLabel(res?.strategy)}`
					: '当前没有可用渠道，请检查渠道池配置',
				'路由预览',
				{ confirmButtonText: '知道了' }
			);
		})
		.catch(() => null);
}

const Crud = useCrud({ service: useAiService('route') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '模型名称', prop: 'modelName', minWidth: 200 },
		{ label: '选路策略', prop: 'strategy', minWidth: 120 },
		{ label: '最大重试', prop: 'maxRetry', width: 100, align: 'right' },
		{ label: '失败兜底', prop: 'failover', width: 120 },
		{ label: '超时(ms)', prop: 'timeout', width: 110, align: 'right' },
		{ label: '渠道池', prop: 'channels', minWidth: 120 },
		{ label: '状态', prop: 'status', width: 110 },
		{
			type: 'op',
			width: 200,
			buttons: [
				'edit',
				{
					label: '预览',
					type: 'primary',
					onClick({ scope }: any) {
						onPreview(scope.row);
					}
				},
				'delete'
			]
		}
	]
});

const Upsert = useUpsert({
	dialog: { width: '720px' },
	props: { labelWidth: '110px' },
	items: [
		{
			label: '模型名称',
			prop: 'modelName',
			required: true,
			component: { name: 'cl-select', props: { api: modelOptions, filterable: true } }
		},
		{
			label: '选路策略',
			prop: 'strategy',
			value: 'priority',
			component: { name: 'cl-select', props: { options: strategyOptions } }
		},
		{
			label: '最大重试',
			prop: 'maxRetry',
			value: 2,
			component: { name: 'el-input-number', props: { min: 0, max: 10 } }
		},
		{
			label: '失败兜底',
			prop: 'failover',
			value: 1,
			component: { name: 'cl-select', props: { options: yesNoOptions } }
		},
		{
			label: '超时(ms)',
			prop: 'timeout',
			value: 60000,
			component: { name: 'el-input-number', props: { min: 1000, max: 600000, step: 1000 } }
		},
		{
			label: '渠道池',
			prop: 'channels',
			component: {
				name: 'el-input',
				props: {
					type: 'textarea',
					rows: 5,
					placeholder: '[{"channelId":1,"weight":100,"priority":0,"enabled":1}]'
				}
			},
			tip: 'JSON 数组，元素为 {channelId, weight, priority, enabled}'
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: statusOptions } }
		}
	]
});
</script>

<style lang="scss" scoped>
.text-muted {
	color: var(--el-text-color-placeholder);
}
</style>
