<template>
	<div class="recon-diff">
		<el-card shadow="never">
			<div class="filter">
				<el-input v-model="batchId" placeholder="输入批次ID查询差错" style="width: 220px" clearable />
				<el-button type="primary" @click="load">查询</el-button>
			</div>
			<el-table :data="list" border size="small" v-loading="loading">
				<el-table-column label="类型" width="140">
					<template #default="{ row }">
						<pay-status-tag :value="row.diffType" :map="diffType" />
					</template>
				</el-table-column>
				<el-table-column label="内部订单" prop="orderNo" min-width="150" />
				<el-table-column label="渠道单号" prop="channelOrderNo" min-width="150" />
				<el-table-column label="平台金额" width="140" align="right">
					<template #default="{ row }">
						<pay-money-cell :value="row.platformAmount" />
					</template>
				</el-table-column>
				<el-table-column label="渠道金额" width="140" align="right">
					<template #default="{ row }">
						<pay-money-cell :value="row.channelAmount" />
					</template>
				</el-table-column>
				<el-table-column label="处理状态" width="120">
					<template #default="{ row }">
						<pay-status-tag :value="row.handleStatus" :map="diffHandleStatus" />
					</template>
				</el-table-column>
				<el-table-column label="操作" width="100" align="center">
					<template #default="{ row }">
						<el-button
							v-if="row.handleStatus === 1"
							link
							type="primary"
							@click="openHandle(row)"
						>
							处理
						</el-button>
					</template>
				</el-table-column>
			</el-table>
		</el-card>

		<pay-recon-diff-drawer v-model="drawerVisible" :diff="current" @handled="load" />
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-recon-diff' });

import { ref } from 'vue';
import { payApi } from '../../service';
import { diffHandleStatus, diffType } from '../../utils';
import PayMoneyCell from '../../components/money-cell.vue';
import PayStatusTag from '../../components/status-tag.vue';
import PayReconDiffDrawer from '../../components/recon-diff-drawer.vue';

const batchId = ref('');
const list = ref<any[]>([]);
const loading = ref(false);
const drawerVisible = ref(false);
const current = ref<any>(null);

async function load() {
	if (!batchId.value) return;
	loading.value = true;
	try {
		const res: any = await payApi.recon.request({
			url: '/diffs',
			method: 'get',
			params: { batchId: batchId.value }
		});
		list.value = res?.data || res || [];
	} finally {
		loading.value = false;
	}
}

function openHandle(row: any) {
	current.value = row;
	drawerVisible.value = true;
}
</script>

<style lang="scss" scoped>
.recon-diff .filter {
	display: flex;
	gap: 10px;
	margin-bottom: 12px;
}
</style>
