<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索成员姓名、邮箱" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-teamId="{ scope }">
					{{ teamMap[scope.row.teamId] || scope.row.teamId || '—' }}
				</template>
				<template #column-email="{ scope }">
					<span class="cell-mono">{{ maskEmail(scope.row.email) }}</span>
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
	name: 'ai-member'
});

import { onMounted, reactive } from 'vue';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import { useAiService, fetchAiList, statusOptions } from '../index';
import AiStatusTag from '../components/status-tag.vue';

const { service } = useCool();
const teamMap = reactive<Record<number, string>>({});

onMounted(async () => {
	try {
		const list = await fetchAiList('team');
		(list || []).forEach((t: any) => {
			teamMap[t.id] = t.name;
		});
	} catch {
		// 团队名映射失败不阻塞页面，回退显示 teamId
	}
});

async function teamOptions() {
	const list = await fetchAiList('team');
	return (list || []).map((t: any) => ({ label: t.name, value: t.id }));
}

function maskEmail(email?: string) {
	if (!email) return '—';
	const [name, domain] = String(email).split('@');
	if (!domain) return email;
	const head = name.slice(0, 2);
	return `${head}***@${domain}`;
}

const Crud = useCrud({ service: useAiService('member') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '所属团队', prop: 'teamId', minWidth: 160 },
		{ label: '姓名', prop: 'name', minWidth: 140 },
		{ label: '框架用户ID', prop: 'userId', minWidth: 120 },
		{ label: '邮箱', prop: 'email', minWidth: 200 },
		{ label: '状态', prop: 'status', width: 110 },
		{ label: '备注', prop: 'remark', minWidth: 160, showOverflowTooltip: true },
		{ type: 'op', width: 140, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '560px' },
	props: { labelWidth: '100px' },
	items: [
		{
			label: '所属团队',
			prop: 'teamId',
			required: true,
			component: { name: 'cl-select', props: { api: teamOptions } }
		},
		{
			label: '姓名',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 60 } }
		},
		{
			label: '框架用户',
			prop: 'userId',
			component: {
				name: 'cl-select',
				props: {
					api: async () => {
						const list = await service.base.sys.user.list({});
						return (list || []).map((u: any) => ({ label: u.name, value: u.id }));
					}
				}
			}
		},
		{
			label: '邮箱',
			prop: 'email',
			component: { name: 'el-input', props: { maxlength: 120, placeholder: '选填' } }
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: statusOptions } }
		},
		{
			label: '备注',
			prop: 'remark',
			component: { name: 'el-input', props: { type: 'textarea', rows: 3, maxlength: 255 } }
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
