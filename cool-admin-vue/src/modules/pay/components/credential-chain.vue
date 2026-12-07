<template>
	<div class="credential-chain">
		<div class="head">
			<span>凭证号：{{ voucher?.voucherNo || '-' }}</span>
			<span>业务：{{ voucher?.bizType || '-' }} / {{ voucher?.bizNo || '-' }}</span>
		</div>
		<el-table :data="entries" size="small" border>
			<el-table-column label="账户" min-width="160">
				<template #default="{ row }">{{ row.accountName || row.accountId }}</template>
			</el-table-column>
			<el-table-column label="摘要" prop="direction" width="80">
				<template #default="{ row }">{{ row.direction == 1 ? '借' : '贷' }}</template>
			</el-table-column>
			<el-table-column label="金额" width="160" align="right">
				<template #default="{ row }">
					<pay-money-cell :value="row.amount" :currency="row.currency" />
				</template>
			</el-table-column>
			<el-table-column label="余额" width="160" align="right">
				<template #default="{ row }">
					<pay-money-cell :value="row.balanceAfter" :currency="row.currency" />
				</template>
			</el-table-column>
		</el-table>
	</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import PayMoneyCell from './money-cell.vue';

defineOptions({ name: 'pay-credential-chain' });

const props = defineProps<{
	voucher?: {
		voucherNo?: string;
		bizType?: string;
		bizNo?: string;
		entries?: any[];
	} | null;
}>();

const entries = computed(() => props.voucher?.entries || []);
</script>

<style lang="scss" scoped>
.credential-chain {
	.head {
		display: flex;
		justify-content: space-between;
		padding: 8px 4px;
		color: var(--el-text-color-secondary);
		font-size: 13px;
	}
}
</style>
