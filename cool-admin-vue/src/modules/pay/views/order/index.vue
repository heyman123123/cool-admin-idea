<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索订单号/渠道单号" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>

	<el-drawer v-model="chainVisible" title="凭证链" size="640px">
		<pay-credential-chain v-if="voucher" :voucher="voucher" />
		<el-empty v-else description="暂无凭证" />
	</el-drawer>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-order' });

import { h, ref } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { ElMessage } from 'element-plus';
import { payApi } from '../../service';
import { dictArray, orderStatus } from '../../utils';
import PayMoneyCell from '../../components/money-cell.vue';
import PayCredentialChain from '../../components/credential-chain.vue';

const Crud = useCrud({ service: payApi.order }, app => app.refresh());

const chainVisible = ref(false);
const voucher = ref<any>(null);

const money = (prop: string) => (row: any) =>
	h(PayMoneyCell, { value: row[prop], currency: row.currency });

const Table = useTable({
	columns: [
		{ label: '订单号', prop: 'orderNo', minWidth: 170 },
		{ label: '类型', prop: 'type', width: 90 },
		{ label: '金额', prop: 'amount', width: 140, align: 'right', render: money('amount') },
		{ label: '手续费', prop: 'fee', width: 120, align: 'right', render: money('fee') },
		{ label: '币种', prop: 'currency', width: 80 },
		{ label: '渠道', prop: 'channelCode', width: 100 },
		{ label: '渠道单号', prop: 'channelOrderNo', minWidth: 160 },
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray(orderStatus),
			dictColor: true
		},
		{
			label: '操作',
			type: 'op',
			width: 180,
			buttons: [
				{
					label: '凭证链',
					type: 'primary',
					onClick({ scope }: any) {
						payApi.order
							.request({ url: '/credentialChain', method: 'get', params: { orderNo: scope.orderNo } })
							.then((res: any) => {
								voucher.value = res?.data || res || null;
								chainVisible.value = true;
							})
							.catch(err => ElMessage.error(err?.message || '查询失败'));
					}
				},
				{
					label: '查单',
					type: 'success',
					onClick({ scope }: any) {
						payApi.order
							.request({ url: '/sync', method: 'post', data: { orderNo: scope.orderNo } })
							.then(() => {
								ElMessage.success('已向渠道同步');
								Crud.value?.refresh();
							})
							.catch(err => ElMessage.error(err?.message || '同步失败'));
					}
				}
			]
		}
	]
});
</script>
