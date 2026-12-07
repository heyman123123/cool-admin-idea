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
				title="路由随渠道模型自动生成，可拖动行或点「上移 / 下移」调整顺序"
				class="route-tip"
			/>
		</cl-row>

		<cl-row>
			<cl-table ref="Table" row-key="id" empty-text="暂无路由，保存渠道后自动生成">
				<template #column-orderNum="{ scope }">
					<div class="order-cell">
						<span class="drag-handle" title="拖动调整顺序">⋮⋮</span>
						<span class="order-num">{{ scope.$index + 1 }}</span>
					</div>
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

import { nextTick, onMounted, watch } from 'vue';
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

/** 拖拽：把 fromId 移到 toId 之前/之后（在全局序列中定位，规避分页错位） */
async function dragMove(fromId: number, toId: number, placeAfter: boolean) {
	if (!fromId || !toId || fromId === toId) return;
	const ids = await fullIdList();
	const fi = ids.indexOf(fromId);
	if (fi < 0 || ids.indexOf(toId) < 0) return;
	ids.splice(fi, 1);
	const ti = ids.indexOf(toId);
	ids.splice(ti + (placeAfter ? 1 : 0), 0, fromId);
	await persistOrder(ids);
}

// —— 原生 HTML5 拖拽（vuedraggable/sortablejs 不直接操作 el-table 内部，故用原生事件绑定）——
const dragFromIndex = { v: -1 };

function bindRowDrag() {
	const root: HTMLElement | undefined = (Table.value as any)?.Table?.value?.$el;
	const tbody = root?.querySelector('.el-table__body-wrapper tbody') as HTMLElement | null;
	if (!tbody) return;
	const rows = Array.from(tbody.querySelectorAll('tr')) as HTMLElement[];
	const data = ((Table.value as any)?.data?.value || []) as any[];

	rows.forEach((tr, idx) => {
		tr.setAttribute('draggable', 'true');
		tr.ondragstart = (e: DragEvent) => {
			dragFromIndex.v = idx;
			tr.classList.add('is-dragging');
			if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
		};
		tr.ondragend = () => {
			tr.classList.remove('is-dragging');
			tbody.querySelectorAll('tr').forEach(t => t.classList.remove('is-drop-target'));
		};
		tr.ondragover = (e: DragEvent) => {
			e.preventDefault();
			if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
			tr.classList.add('is-drop-target');
		};
		tr.ondragleave = () => tr.classList.remove('is-drop-target');
		tr.ondrop = (e: DragEvent) => {
			e.preventDefault();
			tr.classList.remove('is-drop-target');
			const from = dragFromIndex.v;
			const to = idx;
			dragFromIndex.v = -1;
			if (from < 0 || from === to) return;
			const fromRow = data[from];
			const toRow = data[to];
			if (!fromRow || !toRow) return;
			dragMove(Number(fromRow.id), Number(toRow.id), from < to);
		};
	});
}

const Crud = useCrud({ service: useAiService('route') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 52 },
		{ label: '顺序', prop: 'orderNum', width: 78, align: 'center' },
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

// 数据刷新后重新绑定拖拽（行 DOM 会被重建）
watch(
	() => (Table.value as any)?.data?.value,
	() => nextTick(() => setTimeout(bindRowDrag, 30))
);

onMounted(() => {
	nextTick(() => setTimeout(bindRowDrag, 300));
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

.order-cell {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
}

.drag-handle {
	cursor: grab;
	color: var(--el-text-color-placeholder);
	letter-spacing: -2px;
	font-size: 14px;
	user-select: none;

	&:active {
		cursor: grabbing;
	}
}

.order-num {
	font-variant-numeric: tabular-nums;
	color: var(--el-text-color-regular);
}

:deep(.el-table__body tr.is-dragging) {
	opacity: 0.5;
}

:deep(.el-table__body tr.is-drop-target) {
	box-shadow: inset 0 2px 0 0 var(--el-color-primary);
}
</style>
