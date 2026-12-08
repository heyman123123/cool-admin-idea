<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索模型名称" />
		</cl-row>

		<cl-row>
			<el-alert
				type="info"
				:closable="false"
				show-icon
				title="路由随渠道模型自动生成，可用「上移 / 下移」调整顺序"
				class="route-tip"
			/>
		</cl-row>

		<cl-row>
			<cl-table ref="Table" row-key="id" empty-text="暂无路由，保存渠道后自动生成">
				<template #column-orderNum="{ scope }">
					<span class="order-num">{{ scope.$index + 1 }}</span>
				</template>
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
import { useAiService, fetchAiList, strategyOptions, statusOptions, yesNoOptions, parseJson } from '../index';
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

// —— 排序 ——

/** 拉取全量路由（按 orderNum 升序），返回 id 数组，保证跨分页的顺序也全局正确 */
async function fullIdList(): Promise<number[]> {
	const list = await fetchAiList('route');
	return (list || []).map((r: any) => Number(r.id)).filter(id => !!id);
}

async function persistOrder(ids: number[]) {
	await service.request({ url: '/admin/ai/route/sort', method: 'POST', data: { ids } });
	ElMessage.success('顺序已保存');
	Crud.value?.refresh();
}

/** 上移 / 下移（dir=-1 上移，1 下移） */
async function moveRow(row: any, dir: number) {
	const ids = await fullIdList();
	const i = ids.indexOf(Number(row.id));
	const j = i + dir;
	if (i < 0 || j < 0 || j >= ids.length) {
		ElMessage.info(dir < 0 ? '已经是第一个' : '已经是最后一个');
		return;
	}
	[ids[i], ids[j]] = [ids[j], ids[i]];
	await persistOrder(ids);
}

const Crud = useCrud({ service: useAiService('route') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 52 },
		{ label: '顺序', prop: 'orderNum', width: 72, align: 'center' },
		{ label: '模型名称', prop: 'modelName', minWidth: 200 },
		{ label: '选路策略', prop: 'strategy', minWidth: 110 },
		{ label: '最大重试', prop: 'maxRetry', width: 96, align: 'right' },
		{ label: '失败兜底', prop: 'failover', width: 110 },
		{ label: '超时(ms)', prop: 'timeout', width: 108, align: 'right' },
		{ label: '渠道池', prop: 'channels', minWidth: 110 },
		{ label: '状态', prop: 'status', width: 108 },
		{
			type: 'op',
			width: 260,
			buttons: [
				'edit',
				{
					label: '上移',
					type: 'primary',
					onClick({ scope }: any) {
						moveRow(scope.row, -1);
					}
				},
				{
					label: '下移',
					type: 'primary',
					onClick({ scope }: any) {
						moveRow(scope.row, 1);
					}
				},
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

.route-tip {
	margin-bottom: 4px;
}

.order-num {
	font-variant-numeric: tabular-nums;
	color: var(--el-text-color-regular);
}
</style>
