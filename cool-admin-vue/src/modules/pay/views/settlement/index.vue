<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<el-button type="primary" @click="createVisible = true">生成结算单</el-button>
			<el-button :loading="exporting" @click="doExport">导出结算单</el-button>
			<cl-flex1 />
			<cl-search-key placeholder="搜索结算单号/收款方" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>

	<el-dialog v-model="createVisible" title="生成结算单" width="560px">
		<el-form label-width="90px">
			<el-form-item label="收款方ID" required>
				<el-input v-model="createForm.receiverId" />
			</el-form-item>
			<el-form-item label="收款方名称">
				<el-input v-model="createForm.receiverName" />
			</el-form-item>
			<el-form-item label="币种" required>
				<el-input v-model="createForm.currency" placeholder="USD" />
			</el-form-item>
			<el-form-item label="账期开始">
				<el-date-picker
					v-model="createForm.periodStart"
					type="date"
					value-format="YYYY-MM-DD"
				/>
			</el-form-item>
			<el-form-item label="账期结束">
				<el-date-picker v-model="createForm.periodEnd" type="date" value-format="YYYY-MM-DD" />
			</el-form-item>
		</el-form>
		<template #footer>
			<el-button @click="createVisible = false">取消</el-button>
			<el-button type="primary" :loading="saving" @click="doCreate">生成</el-button>
		</template>
	</el-dialog>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-settlement' });

import { h, reactive, ref } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { ElMessage, ElMessageBox } from 'element-plus';
import { payApi } from '../../service';
import { dictArray, settlementStatus } from '../../utils';
import PayMoneyCell from '../../components/money-cell.vue';

const Crud = useCrud({ service: payApi.settlement }, app => app.refresh());

const createVisible = ref(false);
const saving = ref(false);
const exporting = ref(false);
const createForm = reactive<any>({
	receiverId: '',
	receiverName: '',
	currency: 'USD',
	periodStart: '',
	periodEnd: ''
});

const money = (prop: string) => (row: any) =>
	h(PayMoneyCell, { value: row[prop], currency: row.currency });

function act(url: string, data: any, text: string) {
	ElMessageBox.confirm(text, '提示', { type: 'warning' })
		.then(() => payApi.settlement.request({ url, method: 'post', data }))
		.then(() => {
			ElMessage.success('操作成功');
			Crud.value?.refresh();
		})
		.catch(() => null);
}

const Table = useTable({
	columns: [
		{ label: '结算单号', prop: 'settlementNo', minWidth: 160 },
		{ label: '收款方', prop: 'receiverName', minWidth: 140 },
		{ label: '应收', prop: 'receivable', width: 140, align: 'right', render: money('receivable') },
		{ label: '已结', prop: 'settled', width: 140, align: 'right', render: money('settled') },
		{ label: '待结', prop: 'pending', width: 140, align: 'right', render: money('pending') },
		{
			label: '状态',
			prop: 'status',
			width: 110,
			dict: dictArray(settlementStatus),
			dictColor: true
		},
		{
			label: '操作',
			type: 'op',
			width: 200,
			buttons: ({ scope }: any) => {
				const list: any[] = [];
				if (scope.status === 1) {
					list.push({
						label: '确认结算',
						type: 'primary',
						onClick() {
							act('/confirm', { id: scope.id }, `确认结算单 ${scope.settlementNo}？`);
						}
					});
				}
				if (scope.status === 2) {
					list.push({
						label: '打款',
						type: 'success',
						onClick() {
							act('/payout', { id: scope.id }, `确认向收款方打款 ${scope.settlementNo}？`);
						}
					});
				}
				return list;
			}
		}
	]
});

async function doCreate() {
	if (!createForm.receiverId || !createForm.currency) return ElMessage.warning('请填写必填项');
	saving.value = true;
	try {
		await payApi.settlement.request({ url: '/create', method: 'post', data: createForm });
		ElMessage.success('结算单已生成');
		createVisible.value = false;
		Crud.value?.refresh();
	} catch (err: any) {
		ElMessage.error(err?.message || '生成失败');
	} finally {
		saving.value = false;
	}
}

async function doExport() {
	exporting.value = true;
	try {
		const res: any = await payApi.settlement.request({
			url: '/export',
			method: 'get',
			params: {}
		});
		const rows: any[] = res?.rows || res || [];
		if (!rows.length) return ElMessage.warning('暂无可导出的结算单');
		const head = [
			'结算单号',
			'收款方ID',
			'收款方',
			'币种',
			'应收',
			'已结',
			'待结',
			'手续费',
			'状态',
			'账期开始',
			'账期结束'
		];
		const lines = [head.join(',')];
		for (const r of rows) {
			const status = (settlementStatus as any)[r.status]?.label || r.status;
			lines.push(
				[
					r.settlementNo,
					r.receiverId,
					r.receiverName,
					r.currency,
					r.receivable,
					r.settled,
					r.pending,
					r.fee,
					status,
					r.periodStart,
					r.periodEnd
				]
					.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`)
					.join(',')
			);
		}
		const blob = new Blob(['\uFEFF' + lines.join('\n')], {
			type: 'text/csv;charset=utf-8'
		});
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `结算单_${new Date().toISOString().slice(0, 10)}.csv`;
		a.click();
		URL.revokeObjectURL(url);
		ElMessage.success('已导出');
	} catch (err: any) {
		ElMessage.error(err?.message || '导出失败');
	} finally {
		exporting.value = false;
	}
}
</script>
