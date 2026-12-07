<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<el-button type="primary" @click="issueVisible = true">签发 API Key</el-button>
			<cl-flex1 />
			<cl-search-key placeholder="搜索商户ID/前缀" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>

	<el-dialog v-model="issueVisible" title="签发 API Key" width="560px">
		<el-form label-width="90px">
			<el-form-item label="商户ID" required>
				<el-input v-model="issueForm.merchantId" />
			</el-form-item>
			<el-form-item label="权限">
				<el-input v-model="issueForm.perms" placeholder="deposit,withdraw,query" />
			</el-form-item>
		</el-form>
		<el-alert
			v-if="issued"
			title="请立即保存，密钥仅显示一次"
			type="warning"
			:closable="false"
			class="issued"
		>
			<div>API Key：{{ issued.apiKey }}</div>
			<div>Secret：{{ issued.secret }}</div>
		</el-alert>
		<template #footer>
			<el-button @click="closeIssue">关闭</el-button>
			<el-button type="primary" :loading="saving" @click="doIssue">签发</el-button>
		</template>
	</el-dialog>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-api-key' });

import { reactive, ref } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { ElMessage, ElMessageBox } from 'element-plus';
import { payApi } from '../../service';
import { dictArray } from '../../utils';

const Crud = useCrud({ service: payApi.apiKey }, app => app.refresh());

const issueVisible = ref(false);
const saving = ref(false);
const issued = ref<any>(null);
const issueForm = reactive<any>({ merchantId: '', perms: '' });

const Table = useTable({
	columns: [
		{ label: '商户ID', prop: 'merchantId', width: 130 },
		{ label: 'Key前缀', prop: 'keyPrefix', minWidth: 160 },
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray({ 0: { label: '已吊销', type: 'info' }, 1: { label: '有效', type: 'success' } }),
			dictColor: true
		},
		{ label: '权限', prop: 'perms', minWidth: 160 },
		{ label: '创建时间', prop: 'createTime', width: 180 },
		{
			label: '操作',
			type: 'op',
			width: 120,
			buttons: [
				{
					label: '吊销',
					type: 'danger',
					onClick({ scope }: any) {
						ElMessageBox.confirm(`确认吊销 Key ${scope.keyPrefix}？`, '提示', { type: 'warning' })
							.then(() =>
								payApi.apiKey.request({ url: '/revoke', method: 'post', data: { id: scope.id } })
							)
							.then(() => {
								ElMessage.success('已吊销');
								Crud.value?.refresh();
							})
							.catch(() => null);
					}
				}
			]
		}
	]
});

async function doIssue() {
	if (!issueForm.merchantId) return ElMessage.warning('请填写商户ID');
	saving.value = true;
	try {
		const res: any = await payApi.apiKey.request({
			url: '/issue',
			method: 'post',
			data: issueForm
		});
		issued.value = res?.data || res;
		ElMessage.success('签发成功');
		Crud.value?.refresh();
	} catch (err: any) {
		ElMessage.error(err?.message || '签发失败');
	} finally {
		saving.value = false;
	}
}

function closeIssue() {
	issueVisible.value = false;
	issued.value = null;
}
</script>

<style lang="scss" scoped>
.issued {
	margin-top: 12px;
	word-break: break-all;
}
</style>
