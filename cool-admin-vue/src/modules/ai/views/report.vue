<template>
	<div class="ai-report">
		<el-card shadow="never" class="toolbar">
			<div class="toolbar-inner">
				<div class="title">
					<span class="dot"></span>
					用量报表
				</div>
				<div class="filters">
					<el-date-picker
						v-model="range"
						type="daterange"
						value-format="YYYY-MM-DD"
						start-placeholder="开始日期"
						end-placeholder="结束日期"
						:clearable="false"
						@change="reload"
					/>
					<el-select v-model="dimension" style="width: 150px" @change="reload">
						<el-option v-for="d in dimensionOptions" :key="d.value" :label="d.label" :value="d.value" />
					</el-select>
					<el-select v-model="source" style="width: 150px" @change="reload">
						<el-option label="明细（实时）" value="log" />
						<el-option label="日汇总（加速）" value="daily" />
					</el-select>
					<el-button :loading="loading" @click="reload">刷新</el-button>
					<el-button type="primary" :disabled="!rows.length" @click="onExport">导出 Excel</el-button>
				</div>
			</div>
		</el-card>

		<el-result v-if="error" icon="error" title="数据加载失败" :sub-title="error">
			<template #extra>
				<el-button type="primary" @click="reload">重试</el-button>
			</template>
		</el-result>

		<template v-else>
			<el-card shadow="never" class="block">
				<div class="block-title">调用趋势</div>
				<el-skeleton v-if="loading" :rows="6" animated />
				<v-chart v-else-if="trend.length" class="chart" :option="trendOption" autoresize />
				<el-empty v-else description="暂无数据" :image-size="90" />
			</el-card>

			<el-card shadow="never" class="block">
				<div class="block-title">
					汇总明细
					<span class="sub">
						{{ source === 'daily' ? '数据来自 ai_usage_daily（每日汇总，不含当天未结算部分）' : '合计与分组求和一致' }}
					</span>
				</div>
				<el-table
					v-loading="loading"
					:data="rows"
					show-summary
					:summary-method="summaryMethod"
					class="report-table"
					empty-text="暂无数据"
				>
					<el-table-column label="分组" min-width="200">
						<template #default="{ row }">{{ row.name }}</template>
					</el-table-column>
					<el-table-column label="调用次数" prop="requests" width="140" align="right">
						<template #default="{ row }">{{ formatNumber(row.requests) }}</template>
					</el-table-column>
					<el-table-column label="Prompt Tokens" prop="prompt" width="160" align="right">
						<template #default="{ row }">{{ formatNumber(row.prompt) }}</template>
					</el-table-column>
					<el-table-column label="Completion Tokens" prop="completion" width="180" align="right">
						<template #default="{ row }">{{ formatNumber(row.completion) }}</template>
					</el-table-column>
					<el-table-column label="总 Tokens" prop="total" width="150" align="right">
						<template #default="{ row }">{{ formatNumber(row.total) }}</template>
					</el-table-column>
					<el-table-column label="占比" min-width="180">
						<template #default="{ row }">
							<ai-quota-bar :value="sharePercent(row)" />
						</template>
					</el-table-column>
				</el-table>
			</el-card>
		</template>
	</div>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-report'
});

import { computed, onMounted, reactive, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { ElMessage } from 'element-plus';
import { use } from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import VChart from 'vue-echarts';
import { export_json_to_excel } from '/#/excel/utils';
import { useUsage } from '../hooks/use-usage';
import { formatNumber } from '../index';
import AiQuotaBar from '../components/quota-bar.vue';

use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const source = ref<'log' | 'daily'>('log');

const dimensionOptions = [
	{ label: '按团队', value: 'team' },
	{ label: '按成员', value: 'member' },
	{ label: '按模型', value: 'model' },
	{ label: '按渠道', value: 'channel' },
	{ label: '按密钥', value: 'apikey' }
];

const range = ref<[string, string]>([
	dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
	dayjs().format('YYYY-MM-DD')
]);
const dimension = ref('team');

const { loading, error, data, load } = useUsage();

watch(source, val => {
	if (val === 'daily' && dimension.value === 'apikey') {
		dimension.value = 'team';
	}
});

function toNum(v: any) {
	const n = Number(v);
	return isFinite(n) ? n : 0;
}

const rows = computed(() => {
	const list: any[] = data.value?.rows || [];
	return list.map((r: any) => ({
		name:
			r.dimensionName ??
			r.name ??
			r.label ??
			r.key ??
			r.teamName ??
			r.modelName ??
			r.channelName ??
			(r.dimensionValue != null ? String(r.dimensionValue) : '—'),
		requests: toNum(r.requests ?? r.count ?? r.requestCount),
		prompt: toNum(r.promptTokens),
		completion: toNum(r.completionTokens),
		total: toNum(r.totalTokens ?? r.tokens)
	}));
});

const totalAll = computed(() => rows.value.reduce((s, r) => s + r.total, 0));
const totalRequests = computed(() => rows.value.reduce((s, r) => s + r.requests, 0));
const totalPrompt = computed(() => rows.value.reduce((s, r) => s + r.prompt, 0));
const totalCompletion = computed(() => rows.value.reduce((s, r) => s + r.completion, 0));

function sharePercent(row: any) {
	if (!totalAll.value) return 0;
	return Math.round((row.total / totalAll.value) * 1000) / 10;
}

const trend = computed(() => data.value?.trend || []);

const trendOption = computed(() => {
	const list = trend.value;
	const labels = list.map((t: any) => t.date ?? t.day ?? t.label ?? '');
	const requests = list.map((t: any) => toNum(t.requests ?? t.count ?? t.requestCount));
	const tokens = list.map((t: any) => toNum(t.totalTokens ?? t.tokens));
	return {
		grid: { left: 12, right: 16, top: 40, bottom: 8, containLabel: true },
		tooltip: { trigger: 'axis' },
		legend: { data: ['调用次数', 'Tokens'], right: 8, top: 4, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
		color: ['#4165d7', '#67c23a'],
		xAxis: { type: 'category', data: labels, boundaryGap: false, axisLine: { lineStyle: { color: '#dcdfe6' } } },
		yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f0f2f5' } } },
		series: [
			{ name: '调用次数', type: 'line', smooth: true, showSymbol: false, data: requests, areaStyle: { opacity: 0.08 } },
			{ name: 'Tokens', type: 'line', smooth: true, showSymbol: false, data: tokens }
		]
	};
});

function summaryMethod({ columns }: any) {
	return columns.map((col: any, index: number) => {
		if (index === 0) return '合计';
		if (col.label === '调用次数') return formatNumber(totalRequests.value);
		if (col.label === 'Prompt Tokens') return formatNumber(totalPrompt.value);
		if (col.label === 'Completion Tokens') return formatNumber(totalCompletion.value);
		if (col.label === '总 Tokens') return formatNumber(totalAll.value);
		if (col.label === '占比') return '100%';
		return '';
	});
}

async function reload() {
	const [from, to] = range.value || ['', ''];
	try {
		await load({
			url: source.value === 'daily' ? '/admin/ai/report/daily' : '/admin/ai/report/usage',
			method: 'get',
			params: {
				from,
				to,
				dimension: source.value === 'daily' && dimension.value === 'apikey' ? 'team' : dimension.value
			}
		});
	} catch {
		// error 已由 hook 记录
	}
}

function onExport() {
	if (!rows.value.length) return;
	export_json_to_excel({
		header: ['分组', '调用次数', 'Prompt Tokens', 'Completion Tokens', '总 Tokens', '占比'],
		data: rows.value.map(r => [r.name, r.requests, r.prompt, r.completion, r.total, sharePercent(r) + '%']),
		filename: `ai-usage-${dimension.value}-${source.value}-${range.value[0]}_${range.value[1]}`,
		autoWidth: true
	});
	ElMessage.success('已导出');
}

onMounted(reload);
</script>

<style lang="scss" scoped>
.ai-report {
	height: 100%;
	overflow: auto;
	padding: 20px;
	box-sizing: border-box;
}

.toolbar {
	border-radius: 10px;
	margin-bottom: 16px;

	& :deep(.el-card__body) {
		padding: 14px 20px;
	}

	.toolbar-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		flex-wrap: wrap;
	}

	.title {
		display: flex;
		align-items: center;
		font-size: 16px;
		font-weight: 600;

		.dot {
			width: 6px;
			height: 16px;
			border-radius: 3px;
			background: var(--el-color-primary);
			margin-right: 10px;
		}
	}

	.filters {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
}

.block {
	border-radius: 10px;
	margin-bottom: 16px;

	.block-title {
		display: flex;
		align-items: baseline;
		gap: 10px;
		font-size: 15px;
		font-weight: 600;
		margin-bottom: 12px;

		.sub {
			font-size: 12px;
			font-weight: 400;
			color: var(--el-text-color-placeholder);
		}
	}
}

.chart {
	height: 300px;
	width: 100%;
}

.report-table {
	--el-table-header-bg-color: #f7f9fc;

	:deep(.el-table__footer) {
		font-weight: 600;
	}
}
</style>
