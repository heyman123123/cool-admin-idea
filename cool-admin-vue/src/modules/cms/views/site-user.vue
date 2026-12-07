<template>
	<div class="p-3">
		<cms-site-switch @change="load" />

		<el-card shadow="never">
			<div class="toolbar">
				<el-button type="primary" @click="openAdd">授权用户</el-button>
				<el-button @click="load">刷新</el-button>
			</div>

			<el-table v-loading="loading" :data="rows" border>
				<el-table-column prop="userId" label="用户ID" width="120" />
				<el-table-column label="角色" width="160">
					<template #default="{ row }">
						<el-tag effect="plain">{{ roleLabel(row.role) }}</el-tag>
					</template>
				</el-table-column>
				<el-table-column prop="createTime" label="授权时间" min-width="170" />
				<el-table-column label="操作" width="120">
					<template #default="{ row }">
						<el-button link type="danger" @click="remove(row)">移除</el-button>
					</template>
				</el-table-column>
			</el-table>
			<el-empty v-if="!loading && !rows.length" description="暂无授权用户" />
		</el-card>

		<el-dialog v-model="visible" title="授权站点用户" width="460px">
			<el-form label-width="90px">
				<el-form-item label="用户">
					<el-select v-model="form.userId" filterable style="width: 100%" placeholder="选择用户">
						<el-option
							v-for="u in userOptions"
							:key="u.id"
							:label="`${u.name || u.username}（${u.id}）`"
							:value="u.id"
						/>
					</el-select>
				</el-form-item>
				<el-form-item label="角色">
					<el-select v-model="form.role" style="width: 100%">
						<el-option
							v-for="r in roleOptions"
							:key="r.value"
							:label="r.label"
							:value="r.value"
						/>
					</el-select>
				</el-form-item>
			</el-form>
			<template #footer>
				<el-button @click="visible = false">取消</el-button>
				<el-button type="primary" @click="submit">确定</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-site-user' });

import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCool } from '/@/cool';
import CmsSiteSwitch from '../components/site-switch.vue';
import { useCmsSite } from '../hooks/use-cms-site';

const { service } = useCool();
const api = (service as any).cms['site_user'];
const { currentId } = useCmsSite();

const rows = ref<any[]>([]);
const loading = ref(false);
const visible = ref(false);
const form = ref<any>({ role: 'editor' });
const userOptions = ref<any[]>([]);

const roleOptions = [
	{ label: '管理员', value: 'admin' },
	{ label: '编辑', value: 'editor' },
	{ label: '只读', value: 'viewer' }
];

function roleLabel(r: string) {
	return roleOptions.find(o => o.value === r)?.label || r || '-';
}

async function load() {
	if (!currentId.value) return;
	loading.value = true;
	try {
		rows.value = await api.users({ siteId: currentId.value });
	} catch (e) {
		rows.value = [];
	} finally {
		loading.value = false;
	}
}

async function loadUsers() {
	try {
		const res = await (service as any).base.user.page({ page: 1, size: 200 });
		userOptions.value = res?.list || [];
	} catch (e) {
		userOptions.value = [];
	}
}

function openAdd() {
	form.value = { role: 'editor' };
	visible.value = true;
}

async function submit() {
	if (!form.value.userId) {
		ElMessage.warning('请选择用户');
		return;
	}
	const existing = rows.value
		.filter(r => r.userId !== form.value.userId)
		.map(r => ({ userId: r.userId, role: r.role }));
	await api.assign({
		siteId: currentId.value,
		users: [...existing, { userId: form.value.userId, role: form.value.role }]
	});
	ElMessage.success('已授权');
	visible.value = false;
	load();
}

async function remove(row: any) {
	await ElMessageBox.confirm(`确认移除用户 ${row.userId} 的站点授权？`, '提示', {
		type: 'warning'
	});
	const remain = rows.value
		.filter(r => r.userId !== row.userId)
		.map(r => ({ userId: r.userId, role: r.role }));
	await api.assign({ siteId: currentId.value, users: remain });
	ElMessage.success('已移除');
	load();
}

onMounted(async () => {
	await useCmsSite().load();
	await loadUsers();
	load();
});
</script>

<style lang="scss" scoped>
.toolbar {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
}
</style>
