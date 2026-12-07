<template>
	<div class="pay-dashboard">
		<el-row :gutter="16">
			<el-col v-for="card in cards" :key="card.key" :xs="12" :sm="8" :md="4">
				<el-card shadow="never" class="stat-card">
					<div class="label">{{ card.label }}</div>
					<div class="value">
						<pay-money-cell
							v-if="card.money"
							:value="data[card.key]"
							:currency="card.currency"
						/>
						<span v-else>{{ data[card.key] ?? '-' }}</span>
					</div>
				</el-card>
			</el-col>
		</el-row>

		<el-card shadow="never" class="trial">
			<template #header>
				<div class="trial-head">
					<span>今日试算平衡</span>
					<el-tag :type="data.trialBalance ? 'success' : 'danger'" effect="plain">
						{{ data.trialBalance ? '借贷平衡' : '借贷不平' }}
					</el-tag>
				</div>
			</template>
			<div class="row">
				<span>借方合计</span>
				<pay-money-cell :value="data.totalDebit || '0'" />
			</div>
			<div class="row">
				<span>贷方合计</span>
				<pay-money-cell :value="data.totalCredit || '0'" />
			</div>
		</el-card>
	</div>
</template>

<script lang="ts" setup>
import { onActivated, reactive, ref } from 'vue';
import PayMoneyCell from '../../components/money-cell.vue';
import { payApi } from '../../service';

defineOptions({ name: 'pay-dashboard' });

const data = reactive<any>({});

const cards = ref([
	{ key: 'todayOrderCount', label: '今日订单数' },
	{ key: 'todaySuccessAmount', label: '今日成功金额', money: true, currency: 'USD' },
	{ key: 'pendingWithdraw', label: '待审核提现' },
	{ key: 'pendingDiff', label: '待处理差错' },
	{ key: 'enabledChannels', label: '启用渠道' },
	{ key: 'totalDebit', label: '今日借方', money: true }
]);

async function refresh() {
	const res = await payApi.dashboard.request({ url: '/overview', method: 'get' });
	Object.assign(data, res?.data || res || {});
}

onActivated(refresh);
refresh();
</script>

<style lang="scss" scoped>
.pay-dashboard {
	.stat-card {
		margin-bottom: 16px;
		.label {
			color: var(--el-text-color-secondary);
			font-size: 13px;
			margin-bottom: 8px;
		}
		.value {
			font-size: 20px;
			font-weight: 600;
		}
	}
	.trial {
		margin-top: 8px;
		.trial-head {
			display: flex;
			justify-content: space-between;
			align-items: center;
		}
		.row {
			display: flex;
			justify-content: space-between;
			padding: 6px 0;
			color: var(--el-text-color-regular);
		}
	}
}
</style>
