<template>
	<el-drawer v-model="visible" title="差错处理" size="480px">
		<el-descriptions v-if="diff" :column="1" border>
			<el-descriptions-item label="类型">{{ typeText }}</el-descriptions-item>
			<el-descriptions-item label="内部订单">{{ diff.orderNo || '-' }}</el-descriptions-item>
			<el-descriptions-item label="渠道单号">
				{{ diff.channelOrderNo || '-' }}
			</el-descriptions-item>
			<el-descriptions-item label="平台金额">
				<pay-money-cell :value="diff.platformAmount" />
			</el-descriptions-item>
			<el-descriptions-item label="渠道金额">
				<pay-money-cell :value="diff.channelAmount" />
			</el-descriptions-item>
			<el-descriptions-item label="差额">
				<pay-money-cell :value="diff.diffAmount" />
			</el-descriptions-item>
		</el-descriptions>

		<div class="handle">
			<el-form label-width="80px">
				<el-form-item label="处理结论">
					<el-select v-model="form.handleStatus" placeholder="请选择">
						<el-option label="已补单" :value="2" />
						<el-option label="已冲正" :value="3" />
						<el-option label="已挂账" :value="4" />
					</el-select>
				</el-form-item>
				<el-form-item label="备注">
					<el-input v-model="form.remark" type="textarea" :rows="3" />
				</el-form-item>
			</el-form>
			<el-button type="primary" :loading="loading" @click="submit">提交处理</el-button>
		</div>
	</el-drawer>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { diffType } from '../utils';
import PayMoneyCell from './money-cell.vue';
import { payApi } from '../service';

defineOptions({ name: 'pay-recon-diff-drawer' });

const props = defineProps<{ modelValue: boolean; diff?: any }>();
const emit = defineEmits<{
	'update:modelValue': [boolean];
	handled: [];
}>();

const loading = ref(false);
const form = reactive({ handleStatus: 2, remark: '' });

const visible = computed({
	get: () => props.modelValue,
	set: v => emit('update:modelValue', v)
});

const typeText = computed(() => diffType[Number(props.diff?.diffType)]?.label || '-');

async function submit() {
	if (!props.diff) return;
	loading.value = true;
	try {
		await payApi.recon.request({
			url: '/handleDiff',
			method: 'post',
			data: {
				id: props.diff.id,
				handleStatus: form.handleStatus,
				remark: form.remark
			}
		});
		ElMessage.success('处理成功');
		emit('handled');
		visible.value = false;
	} catch (err: any) {
		ElMessage.error(err?.message || '处理失败');
	} finally {
		loading.value = false;
	}
}
</script>

<style lang="scss" scoped>
.handle {
	margin-top: 20px;
}
</style>
