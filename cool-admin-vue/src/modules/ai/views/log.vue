<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索 requestId" />
		</cl-row>

		<cl-row>
			<cl-search />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-requestId="{ scope }">
					<span class="cell-mono">{{ scope.row.requestId }}</span>
				</template>
				<template #column-keyPrefix="{ scope }">
					<span class="cell-mono">{{ scope.row.keyPrefix || '—' }}</span>
				</template>
				<template #column-status="{ scope }">
					<ai-status-tag :value="scope.row.status" :options="logStatusOptions" />
				</template>
				<template #column-isTest="{ scope }">
					<el-tag
						:type="scope.row.isTest ? 'warning' : 'info'"
						size="small"
						effect="plain"
					>
						{{ scope.row.isTest ? '测试' : '正式' }}
					</el-tag>
				</template>
			</cl-table>
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>

	<el-drawer v-model="detailVisible" title="调用详情" size="520px" destroy-on-close>
		<el-descriptions v-if="detail" :column="1" border size="small">
			<el-descriptions-item label="requestId">
				<span class="cell-mono">{{ detail.requestId }}</span>
			</el-descriptions-item>
			<el-descriptions-item label="模型">{{ detail.modelName }}</el-descriptions-item>
			<el-descriptions-item label="团队 / 成员">{{ detail.teamId }} / {{ detail.memberId }}</el-descriptions-item>
			<el-descriptions-item label="渠道ID">{{ detail.channelId }}</el-descriptions-item>
			<el-descriptions-item label="Prompt Tokens">{{ detail.promptTokens }}</el-descriptions-item>
			<el-descriptions-item label="Completion Tokens">{{ detail.completionTokens }}</el-descriptions-item>
			<el-descriptions-item label="总 Tokens">{{ detail.totalTokens }}</el-descriptions-item>
			<el-descriptions-item label="耗时">{{ detail.duration }} ms</el-descriptions-item>
			<el-descriptions-item label="首字耗时">{{ detail.firstTokenMs ?? '—' }} ms</el-descriptions-item>
			<el-descriptions-item label="是否流式">{{ detail.isStream ? '是' : '否' }}</el-descriptions-item>
			<el-descriptions-item label="HTTP 状态">{{ detail.httpStatus }}</el-descriptions-item>
			<el-descriptions-item label="客户端 IP">{{ detail.clientIp || '—' }}</el-descriptions-item>
			<el-descriptions-item label="类型">{{ detail.isTest ? '测试' : '正式' }}</el-descriptions-item>
			<el-descriptions-item label="错误码">{{ detail.errorCode || '—' }}</el-descriptions-item>
			<el-descriptions-item label="错误信息">{{ detail.errorMsg || '—' }}</el-descriptions-item>
			<el-descriptions-item label="调用时间">{{ detail.createTime }}</el-descriptions-item>
		</el-descriptions>
	</el-drawer>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-log'
});

import { ref } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { useAiService, fetchAiList, logStatusOptions } from '../index';
import AiStatusTag from '../components/status-tag.vue';

const detailVisible = ref(false);
const detail = ref<any>(null);

function openDetail(row: any) {
	detail.value = row;
	detailVisible.value = true;
}

async function modelOptions() {
	const list = await fetchAiList('model');
	return (list || []).map((m: any) => ({ label: m.name, value: m.name }));
}

const Crud = useCrud({ service: useAiService('log') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ label: '调用时间', prop: 'createTime', minWidth: 170, sortable: 'desc' },
		{
			label: 'requestId',
			prop: 'requestId',
			minWidth: 220,
			showOverflowTooltip: true,
			search: { component: { name: 'el-input', props: { placeholder: 'requestId' } } }
		},
		{ label: '团队', prop: 'teamId', width: 100, search: { component: { name: 'el-input', props: { placeholder: '团队ID' } } } },
		{ label: '成员', prop: 'memberId', width: 100 },
		{
			label: 'Key',
			prop: 'keyPrefix',
			width: 140,
			search: { component: { name: 'el-input', props: { placeholder: 'Key 前缀' } } }
		},
		{
			label: '模型',
			prop: 'modelName',
			minWidth: 160,
			search: { component: { name: 'cl-select', props: { api: modelOptions, filterable: true } } }
		},
		{ label: '渠道', prop: 'channelId', width: 90, align: 'right' },
		{ label: 'Prompt', prop: 'promptTokens', width: 100, align: 'right' },
		{ label: 'Completion', prop: 'completionTokens', width: 110, align: 'right' },
		{ label: '总 Tokens', prop: 'totalTokens', width: 110, align: 'right' },
		{ label: '耗时(ms)', prop: 'duration', width: 110, align: 'right' },
		{ label: 'HTTP', prop: 'httpStatus', width: 80, align: 'right' },
		{
			label: '类型',
			prop: 'isTest',
			width: 100,
			search: {
				component: {
					name: 'cl-select',
					props: {
						options: [
							{ label: '正式', value: 0 },
							{ label: '测试', value: 1 }
						]
					}
				}
			}
		},
		{
			label: '状态',
			prop: 'status',
			width: 110,
			search: { component: { name: 'cl-select', props: { options: logStatusOptions } } }
		},
		{
			type: 'op',
			width: 100,
			buttons: [
				{
					label: '详情',
					type: 'primary',
					onClick({ scope }: any) {
						openDetail(scope.row);
					}
				}
			]
		}
	]
});
</script>

<style lang="scss" scoped>
.cell-mono {
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: 13px;
}
</style>
