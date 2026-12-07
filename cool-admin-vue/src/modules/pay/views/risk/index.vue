<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<el-button @click="eventsVisible = true">风控事件</el-button>
			<cl-flex1 />
			<cl-search-key placeholder="搜索币种/KYC等级" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />
	</cl-crud>

	<el-drawer v-model="eventsVisible" title="风控事件" size="720px">
		<el-table :data="events" border size="small" v-loading="eventsLoading">
			<el-table-column label="订单号" prop="orderNo" min-width="150" />
			<el-table-column label="商户" prop="merchantId" width="120" />
			<el-table-column label="命中类型" prop="hitType" width="120" />
			<el-table-column label="动作" prop="action" width="100" />
			<el-table-column label="详情" prop="detail" min-width="180" show-overflow-tooltip />
		</el-table>
	</el-drawer>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-risk' });

import { ref, watch } from 'vue';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { ElMessage } from 'element-plus';
import { payApi } from '../../service';
import { dictArray } from '../../utils';

const Crud = useCrud({ service: payApi.risk }, app => app.refresh());

const eventsVisible = ref(false);
const eventsLoading = ref(false);
const events = ref<any[]>([]);

const Table = useTable({
	columns: [
		{ label: 'KYC等级', prop: 'kycLevel', width: 110 },
		{ label: '币种', prop: 'currency', width: 90 },
		{ label: '单笔限额', prop: 'singleLimit', width: 140 },
		{ label: '日限额', prop: 'dailyLimit', width: 140 },
		{ label: '月限额', prop: 'monthLimit', width: 140 },
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray({ 0: { label: '禁用', type: 'info' }, 1: { label: '启用', type: 'success' } }),
			dictColor: true
		},
		{ type: 'op', width: 140 }
	]
});

const Upsert = useUpsert({
	dialog: { width: '720px' },
	items: [
		{
			prop: 'kycLevel',
			label: 'KYC等级',
			span: 12,
			value: 0,
			component: { name: 'el-input-number', props: { min: 0 } }
		},
		{ prop: 'currency', label: '币种', span: 12, required: true, component: { name: 'el-input' } },
		{ prop: 'singleLimit', label: '单笔限额(最小单位)', span: 12, component: { name: 'el-input' } },
		{ prop: 'dailyLimit', label: '日限额', span: 12, component: { name: 'el-input' } },
		{ prop: 'monthLimit', label: '月限额', span: 12, component: { name: 'el-input' } },
		{
			prop: 'status',
			label: '状态',
			span: 12,
			value: 1,
			component: {
				name: 'el-radio-group',
				options: [
					{ label: '启用', value: 1 },
					{ label: '禁用', value: 0 }
				]
			}
		},
		{ prop: 'remark', label: '备注', span: 24, component: { name: 'el-input', props: { type: 'textarea', rows: 2 } } }
	]
});

watch(eventsVisible, async v => {
	if (!v) return;
	eventsLoading.value = true;
	try {
		const res: any = await payApi.risk.request({
			url: '/events',
			method: 'get',
			params: { page: 1, size: 50 }
		});
		events.value = res?.list || res?.data?.list || res?.data || res || [];
	} catch (err: any) {
		ElMessage.error(err?.message || '加载失败');
	} finally {
		eventsLoading.value = false;
	}
});
</script>
