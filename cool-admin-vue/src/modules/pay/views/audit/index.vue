<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索操作人/动作/对象" />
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
defineOptions({ name: 'pay-audit' });

import { useCrud, useTable } from '@cool-vue/crud';
import { payApi } from '../../service';

const Crud = useCrud({ service: payApi.audit }, app => app.refresh());

const Table = useTable({
	columns: [
		{ label: '操作人', prop: 'operatorId', width: 120 },
		{ label: '动作', prop: 'action', width: 160 },
		{ label: '对象类型', prop: 'targetType', width: 130 },
		{ label: '对象', prop: 'targetId', width: 140 },
		{ label: '详情', prop: 'detail', minWidth: 220, showOverflowTooltip: true },
		{ label: '时间', prop: 'createTime', width: 180 }
	]
});
</script>
