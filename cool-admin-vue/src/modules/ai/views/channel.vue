<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索渠道名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-providerId="{ scope }">
					{{ providerMap[scope.row.providerId] || '—' }}
				</template>
				<template #column-apiKeyPrefix="{ scope }">
					<span class="cell-mono">{{ scope.row.apiKeyPrefix ? scope.row.apiKeyPrefix + '••••••' : '未配置' }}</span>
				</template>
				<template #column-models="{ scope }">
					<el-tag v-for="m in parseJson(scope.row.models, [])" :key="m" size="small" effect="plain" class="model-tag">
						{{ m }}
					</el-tag>
					<span v-if="!parseJson(scope.row.models, []).length" class="text-muted">全部</span>
				</template>
				<template #column-status="{ scope }">
					<ai-status-tag :value="scope.row.status" :options="channelStatusOptions" />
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
	name: 'ai-channel'
});

import { onMounted, reactive } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import { useAiService, fetchAiList, channelStatusOptions, parseJson } from '../index';
import AiStatusTag from '../components/status-tag.vue';

const { service } = useCool();
const providerMap = reactive<Record<number, string>>({});

onMounted(async () => {
	try {
		const list = await fetchAiList('provider');
		(list || []).forEach((p: any) => {
			providerMap[p.id] = p.name;
		});
	} catch {
		// 厂商名映射失败回退
	}
});

async function providerOptions() {
	const list = await fetchAiList('provider');
	return (list || []).map((p: any) => ({ label: p.name, value: p.id }));
}

async function modelOptions() {
	const list = await fetchAiList('model');
	return (list || []).map((m: any) => ({ label: m.name, value: m.name }));
}

// 测试连通
function onTest(row: any) {
	const loading = ElMessage({ message: '正在测试连通…', duration: 0, type: 'info' });
	service
		.request({ url: '/admin/ai/channel/test', method: 'POST', data: { id: row.id } })
		.then((res: any) => {
			loading.close();
			if (res?.ok) {
				ElMessage.success(`连通正常，耗时 ${res.latencyMs}ms`);
			} else {
				ElMessage.error(`连通失败：${res?.error || '未知错误'}`);
			}
			Crud.value?.refresh();
		})
		.catch(() => loading.close());
}

// 停用 / 启用
function onToggle(row: any) {
	const next = row.status === 1 ? 0 : 1;
	ElMessageBox.confirm(
		next === 0 ? '停用后该渠道将不再参与选路，确定停用？' : '确定启用该渠道？',
		next === 0 ? '停用渠道' : '启用渠道',
		{ type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
	)
		.then(() => {
			return service.request({
				url: '/admin/ai/channel/setStatus',
				method: 'POST',
				data: { id: row.id, status: next }
			});
		})
		.then(() => {
			ElMessage.success('操作成功');
			Crud.value?.refresh();
		})
		.catch(() => null);
}

const Crud = useCrud({ service: useAiService('channel') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '渠道名称', prop: 'name', minWidth: 150 },
		{ label: '所属厂商', prop: 'providerId', minWidth: 120 },
		{ label: '接入地址', prop: 'baseUrl', minWidth: 200, showOverflowTooltip: true },
		{ label: 'API Key', prop: 'apiKeyPrefix', minWidth: 160 },
		{ label: '支持模型', prop: 'models', minWidth: 200 },
		{ label: '权重', prop: 'weight', width: 90, align: 'right' },
		{ label: '优先级', prop: 'priority', width: 90, align: 'right' },
		{ label: '状态', prop: 'status', width: 120 },
		{ label: '最近检测', prop: 'lastCheckTime', minWidth: 170 },
		{
			type: 'op',
			width: 240,
			buttons: [
				'edit',
				{
					label: '测试',
					type: 'primary',
					onClick({ scope }: any) {
						onTest(scope.row);
					}
				},
				{
					label: '停用/启用',
					type: 'warning',
					onClick({ scope }: any) {
						onToggle(scope.row);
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
			label: '所属厂商',
			prop: 'providerId',
			required: true,
			component: { name: 'cl-select', props: { api: providerOptions } }
		},
		{
			label: '渠道名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 100 } }
		},
		{
			label: '接入地址',
			prop: 'baseUrl',
			required: true,
			component: { name: 'el-input', props: { maxlength: 255, placeholder: '如 https://api.deepseek.com' } }
		},
		{
			label: 'API Key',
			prop: 'apiKey',
			component: {
				name: 'el-input',
				props: { type: 'password', showPassword: true, maxlength: 255, placeholder: '编辑时留空表示不修改' }
			}
		},
		{
			label: '支持模型',
			prop: 'models',
			component: { name: 'cl-select', props: { api: modelOptions, multiple: true, collapseTags: true } }
		},
		{
			label: '权重',
			prop: 'weight',
			value: 100,
			component: { name: 'el-input-number', props: { min: 0, max: 10000 } }
		},
		{
			label: '优先级',
			prop: 'priority',
			value: 0,
			component: { name: 'el-input-number', props: { min: 0, max: 10000 } }
		},
		{
			label: '超时(ms)',
			prop: 'timeout',
			value: 60000,
			component: { name: 'el-input-number', props: { min: 1000, max: 600000, step: 1000 } }
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: channelStatusOptions } }
		},
		{
			label: '扩展配置',
			prop: 'extraConfig',
			component: {
				name: 'el-input',
				props: { type: 'textarea', rows: 3, placeholder: 'JSON 字符串，可留空' }
			}
		}
	]
});
</script>

<style lang="scss" scoped>
.cell-mono {
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: 13px;
}

.model-tag {
	margin-right: 6px;
	margin-bottom: 4px;
}

.text-muted {
	color: var(--el-text-color-placeholder);
}
</style>
