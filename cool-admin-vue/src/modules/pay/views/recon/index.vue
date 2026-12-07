<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<el-button type="primary" @click="importVisible = true">导入账单</el-button>
			<cl-flex1 />
			<cl-search-key placeholder="搜索批次号/渠道" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>

	<el-dialog v-model="importVisible" title="导入对账账单" width="680px">
		<el-form label-width="90px">
			<el-form-item label="渠道代码" required>
				<el-input v-model="importForm.channelCode" placeholder="creem" />
			</el-form-item>
			<el-form-item label="账单日期" required>
				<el-date-picker v-model="importForm.billDate" type="date" value-format="YYYY-MM-DD" />
			</el-form-item>
			<el-form-item label="账单明细" required>
				<el-input
					v-model="importForm.bills"
					type="textarea"
					:rows="8"
					placeholder='JSON 数组，如 [{"channelOrderNo":"x","orderNo":"D1","amount":"1000","fee":"30","currency":"USD"}]'
				/>
			</el-form-item>
		</el-form>
		<template #footer>
			<el-button @click="importVisible = false">取消</el-button>
			<el-button type="primary" :loading="saving" @click="doImport">导入并匹配</el-button>
		</template>
	</el-dialog>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-recon' });

import { reactive, ref } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { ElMessage } from 'element-plus';
import { payApi } from '../../service';
import { dictArray, reconStatus } from '../../utils';

const Crud = useCrud({ service: payApi.recon }, app => app.refresh());

const importVisible = ref(false);
const saving = ref(false);
const importForm = reactive<any>({ channelCode: '', billDate: '', bills: '' });

const Table = useTable({
	columns: [
		{ label: '批次号', prop: 'batchNo', minWidth: 170 },
		{ label: '渠道', prop: 'channelCode', width: 110 },
		{ label: '账单日', prop: 'billDate', width: 120 },
		{ label: '总数', prop: 'totalCount', width: 90 },
		{ label: '已匹配', prop: 'matchedCount', width: 90 },
		{ label: '差异', prop: 'diffCount', width: 90 },
		{
			label: '状态',
			prop: 'status',
			width: 110,
			dict: dictArray(reconStatus),
			dictColor: true
		},
		{
			label: '操作',
			type: 'op',
			width: 140,
			buttons: [
				{
					label: '重新匹配',
					type: 'primary',
					onClick({ scope }: any) {
						payApi.recon
							.request({ url: '/match', method: 'post', data: { batchId: scope.id } })
							.then(() => {
								ElMessage.success('匹配完成');
								Crud.value?.refresh();
							})
							.catch(err => ElMessage.error(err?.message || '匹配失败'));
					}
				}
			]
		}
	]
});

async function doImport() {
	if (!importForm.channelCode || !importForm.billDate) return ElMessage.warning('请填写必填项');
	let bills: any[] = [];
	try {
		bills = JSON.parse(importForm.bills || '[]');
	} catch {
		return ElMessage.error('账单明细不是合法 JSON');
	}
	saving.value = true;
	try {
		await payApi.recon.request({
			url: '/import',
			method: 'post',
			data: {
				channelCode: importForm.channelCode,
				billDate: importForm.billDate,
				bills
			}
		});
		ElMessage.success('导入完成');
		importVisible.value = false;
		Crud.value?.refresh();
	} catch (err: any) {
		ElMessage.error(err?.message || '导入失败');
	} finally {
		saving.value = false;
	}
}
</script>
