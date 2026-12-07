<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索商户ID/渠道单号" />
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
defineOptions({ name: 'pay-withdraw' });

import { h } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { ElMessage, ElMessageBox } from 'element-plus';
import { payApi } from '../../service';
import { dictArray, reviewStatus, withdrawStatus } from '../../utils';
import PayMoneyCell from '../../components/money-cell.vue';

const Crud = useCrud({ service: payApi.withdraw }, app => app.refresh());

const money = (prop: string) => (row: any) =>
	h(PayMoneyCell, { value: row[prop], currency: row.currency });

function act(url: string, data: any, confirmText: string) {
	ElMessageBox.confirm(confirmText, '提示', { type: 'warning' })
		.then(() => {
			payApi.withdraw
				.request({ url, method: 'post', data })
				.then(() => {
					ElMessage.success('操作成功');
					Crud.value?.refresh();
				})
				.catch(err => ElMessage.error(err?.message || '操作失败'));
		})
		.catch(() => null);
}

const Table = useTable({
	columns: [
		{ label: '提现单号', prop: 'orderNo', minWidth: 160 },
		{ label: '商户ID', prop: 'merchantId', width: 120 },
		{ label: '金额', prop: 'amount', width: 140, align: 'right', render: money('amount') },
		{ label: '手续费', prop: 'fee', width: 120, align: 'right', render: money('fee') },
		{ label: '币种', prop: 'currency', width: 80 },
		{
			label: '审核状态',
			prop: 'reviewStatus',
			width: 110,
			dict: dictArray(reviewStatus),
			dictColor: true
		},
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray(withdrawStatus),
			dictColor: true
		},
		{
			label: '操作',
			type: 'op',
			width: 220,
			buttons: ({ scope }: any) => {
				const list: any[] = [];
				if (scope.reviewStatus === 1) {
					list.push({
						label: '通过',
						type: 'success',
						onClick() {
							act('/approve', { id: scope.id }, `确认通过提现单 ${scope.orderNo}？`);
						}
					});
					list.push({
						label: '驳回',
						type: 'danger',
						onClick() {
							act('/reject', { id: scope.id }, `确认驳回提现单 ${scope.orderNo}？驳回将解冻资金`);
						}
					});
				}
				if (scope.reviewStatus === 2 && scope.status === 2) {
					list.push({
						label: '打款',
						type: 'primary',
						onClick() {
							act('/payout', { id: scope.id }, `确认向渠道发起打款 ${scope.orderNo}？`);
						}
					});
				}
				return list;
			}
		}
	]
});
</script>
