<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索账户号/归属ID" />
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
defineOptions({ name: 'pay-account' });

import { h } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { payApi } from '../../service';
import { accountType, dictArray } from '../../utils';
import PayMoneyCell from '../../components/money-cell.vue';

const Crud = useCrud({ service: payApi.account }, app => app.refresh());

const money = (prop: string) => (row: any) =>
	h(PayMoneyCell, { value: row[prop], currency: row.currency });

const Table = useTable({
	columns: [
		{ label: '账户号', prop: 'accountNo', minWidth: 160 },
		{
			label: '账户类型',
			prop: 'accountType',
			width: 130,
			dict: dictArray(accountType),
			dictColor: true
		},
		{ label: '归属类型', prop: 'ownerType', width: 100 },
		{ label: '归属ID', prop: 'ownerId', width: 120 },
		{ label: '币种', prop: 'currency', width: 90 },
		{ label: '可用', prop: 'available', width: 150, align: 'right', render: money('available') },
		{ label: '冻结', prop: 'frozen', width: 150, align: 'right', render: money('frozen') },
		{ label: '余额', prop: 'balance', width: 150, align: 'right', render: money('balance') }
	]
});
</script>
