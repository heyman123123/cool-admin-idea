<template>
	<cl-crud ref="Crud">
		<el-alert
			v-if="errorMessage"
			type="error"
			:closable="false"
			show-icon
			class="mb-3"
		>
			<template #title>
				<span>{{ errorMessage }}</span>
				<el-button link type="danger" @click="retry">重试</el-button>
			</template>
		</el-alert>
		<cl-row>
			<cl-refresh-btn />
			<cl-flex1 />
			<cl-filter label="站点">
				<cl-select
					prop="siteId"
					:options="siteOptions"
					clearable
					filterable
					:width="220"
				/>
			</cl-filter>
			<cl-filter label="状态">
				<cl-select
					prop="status"
					:options="statusOptions"
					clearable
					:width="140"
				/>
			</cl-filter>
			<cl-search-key placeholder="搜索用户名、手机、邮箱或昵称" :width="260" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>
</template>

<script lang="ts" setup>
defineOptions({ name: 'saas-member' });

import { computed, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCrud, useTable } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import { useCmsSite } from '/$/cms/hooks/use-cms-site';
import SaasMemberService from '../service/member';

const { service } = useCool();
const api = new SaasMemberService();
const { sites, load: loadSites } = useCmsSite();
const errorMessage = ref('');

const siteOptions = computed(() =>
	sites.value.map(site => ({ label: site.name || site.code || `站点 ${site.id}`, value: site.id }))
);

const statusOptions = [
	{ label: '禁用', value: 0, type: 'info' },
	{ label: '启用', value: 1, type: 'success' }
];

// 列表脱敏（DESIGN S25）：手机 138****1234，邮箱 a***@example.com
function maskPhone(value?: string | null) {
	const phone = String(value || '').trim();
	if (!phone) return '—';
	return phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone;
}

function maskEmail(value?: string | null) {
	const email = String(value || '').trim();
	if (!email) return '—';
	const [local, domain] = email.split('@');
	if (!domain) return email;
	return `${local.slice(0, 1)}***@${domain}`;
}

function showError(error: any, fallback: string) {
	errorMessage.value = error?.message || fallback;
	ElMessage.error(errorMessage.value);
}

async function toggleStatus(row: any) {
	const next = row.status ? 0 : 1;
	try {
		await ElMessageBox.confirm(
			`确认${next ? '启用' : '停用'}会员「${row.nickname || row.username}」？`,
			'确认操作',
			{ type: next ? 'info' : 'warning' }
		);
		await api.update({ id: row.id, siteId: row.siteId, status: next });
		ElMessage.success(next ? '会员已启用' : '会员已停用');
		Crud.value?.refresh();
	} catch (error: any) {
		if (error !== 'cancel' && error !== 'close') showError(error, '状态更新失败');
	}
}

async function resetPassword(row: any) {
	try {
		const { value } = await ElMessageBox.prompt(
			'密码至少 8 位，并同时包含字母和数字。密码不会回显。',
			`重置「${row.nickname || row.username}」的密码`,
			{
				inputType: 'password',
				inputPlaceholder: '请输入新密码',
				inputValidator: (password: string) =>
					/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)
						? true
						: '密码至少 8 位，并同时包含字母和数字',
						showCancelButton: true,
						confirmButtonText: '确认重置',
						cancelButtonText: '取消',
						type: 'warning'
					}
		);
		await api.request({
			url: '/resetPassword',
			method: 'POST',
			data: { id: row.id, siteId: row.siteId, password: value }
		});
		ElMessage.success('密码已重置，请使用新密码登录');
	} catch (error: any) {
		if (error !== 'cancel' && error !== 'close') showError(error, '密码重置失败');
	}
}

const Table = useTable({
	columns: [
		{
			label: '站点',
			prop: 'siteId',
			minWidth: 150,
			formatter: (_row: any, _column: any, value: number) =>
				siteOptions.value.find(site => site.value === value)?.label || value || '—'
		},
		{ label: '用户名', prop: 'username', minWidth: 140 },
		{ label: '昵称', prop: 'nickname', minWidth: 130 },
		{
			label: '手机',
			prop: 'phone',
			minWidth: 140,
			formatter: (_row: any, _column: any, value: string) => maskPhone(value)
		},
		{
			label: '邮箱',
			prop: 'email',
			minWidth: 190,
			showOverflowTooltip: true,
			formatter: (_row: any, _column: any, value: string) => maskEmail(value)
		},
		{ label: '状态', prop: 'status', dict: statusOptions, width: 100 },
		{ label: '最后登录', prop: 'lastLoginTime', width: 170 },
		{ label: '创建时间', prop: 'createTime', width: 170 },
		{
			type: 'op',
			label: '操作',
			width: 190,
			buttons: [
				{
					label: '启用/停用',
					type: 'primary',
					onClick: ({ scope }: any) => toggleStatus(scope.row)
				},
				{
					label: '重置密码',
					type: 'warning',
					onClick: ({ scope }: any) => resetPassword(scope.row)
				}
			]
		}
	]
});

const Crud = useCrud(
	{
		service: api,
		onRefresh: async (params: any, { next }: any) => {
			errorMessage.value = '';
			try {
				return await next(params);
			} catch (error: any) {
				showError(error, '会员列表加载失败');
				throw error;
			}
		}
	},
	app => {
		void loadSites();
		app.refresh();
	}
);

function retry() {
	errorMessage.value = '';
	void loadSites(true);
	Crud.value?.refresh();
}
</script>
