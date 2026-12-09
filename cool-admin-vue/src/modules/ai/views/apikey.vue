<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索密钥名称、Key 前缀" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-keyPrefix="{ scope }">
					<span class="cell-mono">{{ scope.row.keyPrefix || 'sk-' }}••••••</span>
				</template>
				<template #column-teamId="{ scope }">
					{{ teamMap[scope.row.teamId] || '—' }}
				</template>
				<template #column-memberId="{ scope }">
					{{ memberMap[scope.row.memberId] || '—' }}
				</template>
				<template #column-allowedModels="{ scope }">
					<ai-collapse-tags :items="modelList(scope.row)" empty-text="全部模型" />
				</template>
				<template #column-status="{ scope }">
					<ai-status-tag :value="scope.row.status" :options="apiKeyStatusOptions" />
				</template>
				<template #column-tokenRemain="{ scope }">
					<span class="cell-mono">{{ remainText(scope.row) }}</span>
				</template>
			</cl-table>
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />
	</cl-crud>

	<ai-secret-key-dialog v-model="keyDialogVisible" :plain-key="plainKey" />
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-apikey'
});

import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import {
	useAiService,
	fetchAiList,
	apiKeyStatusOptions,
	statusOptions,
	parseJson
} from '../index';
import AiStatusTag from '../components/status-tag.vue';
import AiSecretKeyDialog from '../components/secret-key-dialog.vue';
import AiCollapseTags from '../components/collapse-tags.vue';

const { service } = useCool();
const teamMap = reactive<Record<number, string>>({});
const memberMap = reactive<Record<number, string>>({});
const keyDialogVisible = ref(false);
const plainKey = ref('');

onMounted(async () => {
	try {
		const teams = await fetchAiList('team');
		(teams || []).forEach((t: any) => (teamMap[t.id] = t.name));
		const members = await fetchAiList('member');
		(members || []).forEach((m: any) => (memberMap[m.id] = m.name));
	} catch {
		// 名称映射失败不阻塞
	}
});

async function teamOptions() {
	const list = await fetchAiList('team');
	return (list || []).map((t: any) => ({ label: t.name, value: t.id }));
}

async function memberOptions() {
	const list = await fetchAiList('member');
	return (list || []).map((m: any) => ({ label: m.name, value: m.id }));
}

function modelList(row: any): string[] {
	return parseJson(row.allowedModels, []) || [];
}

/** 平台 Key 剩余 token：有配额则 配额-已用，否则不限 */
function remainText(row: any) {
	const used = Number(row?.usedTokens) || 0;
	const quota = row?.tokenQuota == null || row?.tokenQuota === '' ? null : Number(row.tokenQuota);
	if (quota == null || !isFinite(quota) || quota <= 0) {
		return `已用 ${used} / 不限`;
	}
	const remain = Math.max(0, quota - used);
	return `${remain} / ${quota}（已用 ${used}）`;
}

async function modelOptions() {
	const list = await fetchAiList('model');
	return (list || []).map((m: any) => ({ label: m.name, value: m.name }));
}

// 重新生成
function onRegenerate(row: any) {
	ElMessageBox.confirm('重新生成后旧 Key 立即失效，正在使用的调用会中断，确定继续？', '重新生成密钥', {
		type: 'warning',
		confirmButtonText: '确定生成',
		cancelButtonText: '取消'
	})
		.then(() => service.request({ url: '/admin/ai/apikey/regenerate', method: 'POST', data: { id: row.id } }))
		.then((res: any) => {
			plainKey.value = res?.plainKey || '';
			keyDialogVisible.value = true;
			Crud.value?.refresh();
		})
		.catch(() => null);
}

// 停用 / 启用
function onToggle(row: any) {
	const next = row.status === 1 ? 0 : 1;
	ElMessageBox.confirm(
		next === 0 ? '停用后该 Key 将无法调用，确定停用？' : '确定启用该 Key？',
		next === 0 ? '停用密钥' : '启用密钥',
		{ type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
	)
		.then(() =>
			service.request({ url: '/admin/ai/apikey/setStatus', method: 'POST', data: { id: row.id, status: next } })
		)
		.then(() => {
			ElMessage.success('操作成功');
			Crud.value?.refresh();
		})
		.catch(() => null);
}

const Crud = useCrud({ service: useAiService('apikey') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '密钥名称', prop: 'name', minWidth: 150 },
		{ label: 'Key', prop: 'keyPrefix', minWidth: 150 },
		{ label: '归属团队', prop: 'teamId', minWidth: 130 },
		{ label: '归属成员', prop: 'memberId', minWidth: 120 },
		{ label: '允许模型', prop: 'allowedModels', minWidth: 180 },
		{ label: 'RPM', prop: 'rpm', width: 90, align: 'right' },
		{ label: 'RPD', prop: 'rpd', width: 90, align: 'right' },
		{ label: '剩余 Token', prop: 'tokenRemain', minWidth: 200 },
		{ label: '过期时间', prop: 'expiresAt', minWidth: 170 },
		{ label: '状态', prop: 'status', width: 110 },
		{ label: '最近使用', prop: 'lastUsedTime', minWidth: 170 },
		{
			type: 'op',
			width: 260,
			buttons: [
				'edit',
				{
					label: '重新生成',
					type: 'primary',
					onClick({ scope }: any) {
						onRegenerate(scope.row);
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
	dialog: { width: '640px' },
	props: { labelWidth: '110px' },
	async onSubmit(data: any, { next, done, close }: any) {
		// 新建：走 create 接口，拿到一次性明文 Key
		if (!data.id) {
			try {
				const res: any = await service.request({
					url: '/admin/ai/apikey/create',
					method: 'POST',
					data
				});
				plainKey.value = res?.plainKey || '';
				keyDialogVisible.value = true;
				done();
				close();
				Crud.value?.refresh();
			} catch {
				done();
			}
			return;
		}
		next(data);
	},
	items: [
		{
			label: '密钥名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 80, placeholder: '如 数据组-生产' } }
		},
		{
			label: '归属团队',
			prop: 'teamId',
			required: true,
			component: { name: 'cl-select', props: { api: teamOptions } }
		},
		{
			label: '归属成员',
			prop: 'memberId',
			component: { name: 'cl-select', props: { api: memberOptions } }
		},
		{
			label: '允许模型',
			prop: 'allowedModels',
			component: { name: 'cl-select', props: { api: modelOptions, multiple: true, collapseTags: true } },
			tip: '留空表示允许访问全部模型'
		},
		{
			label: 'RPM 限制',
			prop: 'rpm',
			value: 60,
			component: { name: 'el-input-number', props: { min: 0, max: 100000 } }
		},
		{
			label: 'RPD 限制',
			prop: 'rpd',
			value: 5000,
			component: { name: 'el-input-number', props: { min: 0, max: 1000000 } }
		},
		{
			label: 'Token 配额',
			prop: 'tokenQuota',
			component: { name: 'el-input-number', props: { min: 0, max: 1000000000 } },
			tip: '留空或 0 表示不限'
		},
		{
			label: 'IP 白名单',
			prop: 'ipWhitelist',
			component: { name: 'el-input', props: { maxlength: 255, placeholder: '逗号分隔，留空不限' } }
		},
		{
			label: '过期时间',
			prop: 'expiresAt',
			component: {
				name: 'el-date-picker',
				props: {
					type: 'datetime',
					valueFormat: 'YYYY-MM-DD HH:mm:ss',
					placeholder: '留空表示永久有效'
				}
			}
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: apiKeyStatusOptions } }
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
