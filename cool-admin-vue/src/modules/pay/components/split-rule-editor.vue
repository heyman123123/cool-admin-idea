<template>
	<div class="split-rule-editor">
		<el-table :data="rows" size="small" border>
			<el-table-column label="收款方ID" width="120">
				<template #default="{ row }">
					<el-input v-model="row.receiverId" size="small" placeholder="ID" />
				</template>
			</el-table-column>
			<el-table-column label="收款方名称" min-width="200">
				<template #default="{ row }">
					<el-input v-model="row.receiverName" size="small" placeholder="名称" />
				</template>
			</el-table-column>
			<el-table-column label="方式" width="96">
				<template #default="{ row }">
					<el-select v-model="row.method" size="small">
						<el-option label="比例" :value="1" />
						<el-option label="固定额" :value="2" />
					</el-select>
				</template>
			</el-table-column>
			<el-table-column label="值（比例bp/最小单位）" width="160">
				<template #default="{ row }">
					<el-input v-model.number="row.value" size="small" placeholder="如 3000=30%" />
				</template>
			</el-table-column>
			<el-table-column label="优先级" width="86">
				<template #default="{ row }">
					<el-input v-model.number="row.priority" size="small" />
				</template>
			</el-table-column>
			<el-table-column label="操作" width="64" align="center">
				<template #default="{ $index }">
					<el-button link type="danger" @click="remove($index)">删除</el-button>
				</template>
			</el-table-column>
		</el-table>

		<div class="footer">
			<el-button size="small" @click="add">新增收款方</el-button>
			<div class="sum">
				<span>比例合计：{{ (ratioBp / 100).toFixed(2) }}%</span>
				<span v-if="!hasFixed" :class="diffBp === 0 ? 'ok' : 'warn'">
					{{ diffBp === 0 ? '已平衡' : `差额 ${(diffBp / 100).toFixed(2)}%` }}
				</span>
				<span v-else class="tip">含固定额，按实际金额校验 Σ=订单金额</span>
			</div>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';

defineOptions({ name: 'pay-split-rule-editor' });

export interface SplitItem {
	receiverId?: string | number;
	receiverName?: string;
	method?: number;
	value?: number;
	priority?: number;
}

const props = defineProps<{ modelValue?: SplitItem[] }>();
const emit = defineEmits<{ 'update:modelValue': [SplitItem[]] }>();

const rows = computed<SplitItem[]>({
	get: () => props.modelValue || [],
	set: v => emit('update:modelValue', v)
});

const ratioBp = computed(() =>
	rows.value.filter(r => r.method === 1).reduce((s, r) => s + (Number(r.value) || 0), 0)
);
const hasFixed = computed(() => rows.value.some(r => r.method === 2));
const diffBp = computed(() => 10000 - ratioBp.value);

function add() {
	const list = [...rows.value, { method: 1, value: 0, priority: 0 }];
	emit('update:modelValue', list);
}
function remove(index: number) {
	const list = [...rows.value];
	list.splice(index, 1);
	emit('update:modelValue', list);
}
</script>

<style lang="scss" scoped>
.split-rule-editor {
	width: 100%;
	min-width: 0;

	.footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		margin-top: 10px;

		.sum {
			display: flex;
			flex-wrap: wrap;
			gap: 12px;
			font-size: 13px;
			font-variant-numeric: tabular-nums;
			color: var(--el-text-color-secondary);

			.ok {
				color: var(--el-color-success);
			}
			.warn {
				color: var(--el-color-danger);
			}
		}
	}
}
</style>
