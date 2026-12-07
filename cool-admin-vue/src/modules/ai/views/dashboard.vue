<template>
	<div class="ai-dashboard">
		<div class="page-head">
			<div class="head-left">
				<h2>AI 概览大盘</h2>
				<span class="desc">统一网关运行概览，不计费，仅统计用量</span>
			</div>
			<div class="head-right">
				<el-select v-model="range" style="width: 130px" @change="reload">
					<el-option label="今日" value="today" />
					<el-option label="近 7 天" value="7d" />
					<el-option label="本月" value="month" />
				</el-select>
				<el-button :loading="loading" @click="reload">
					<el-icon class="mr4"><refresh /></el-icon>
					刷新
				</el-button>
			</div>
		</div>

		<el-result v-if="error" icon="error" title="大盘数据加载失败" :sub-title="error">
			<template #extra>
				<el-button type="primary" @click="reload">重试</el-button>
			</template>
		</el-result>

		<template v-else>
			<el-row :gutter="16" class="kpi-row">
				<el-col :xs="24" :sm="12" :lg="6">
					<ai-kpi-card label="总调用次数" :value="formatNumber(kpi.requests)" hint="区间内全部请求" />
				</el-col>
				<el-col :xs="24" :sm="12" :lg="6">
					<ai-kpi-card label="总 Tokens" :value="formatNumber(kpi.tokens)" hint="Prompt + Completion" />
				</el-col>
				<el-col :xs="24" :sm="12" :lg="6">
					<ai-kpi-card label="成功率" :value="successRateText" :delta="null" hint="成功请求 / 总请求" />
				</el-col>
				<el-col :xs="24" :sm="12" :lg="6">
					<ai-kpi-card label="活跃密钥" :value="formatNumber(kpi.activeKeys)" hint="区间内有调用" />
				</el-col>
			</el-row>

			<el-row :gutter="16" class="mid-row">
				<el-col :xs="24" :lg="14">
					<el-card shadow="never" class="block">
						<div class="block-title">
							调用趋势
							<el-tag size="small" effect="plain" class="range-tag">{{ rangeLabel }}</el-tag>
						</div>
						<el-skeleton v-if="loading" :rows="6" animated />
						<v-chart v-else-if="trend.length" class="chart" :option="trendOption" autoresize />
						<el-empty v-else description="暂无数据" :image-size="80" />
					</el-card>
				</el-col>

				<el-col :xs="24" :lg="10">
					<el-card shadow="never" class="block">
						<div class="block-title">渠道健康</div>
						<el-skeleton v-if="loading" :rows="5" animated />
						<div v-else-if="channels.length" class="health-list">
							<div v-for="ch in channels" :key="ch.id" class="health-item">
								<div class="health-main">
									<div class="health-name">{{ ch.name || '渠道 ' + ch.id }}</div>
									<div class="health-meta">
										<ai-status-tag :value="ch.status" :options="channelStatusOptions" />
										<span class="meta-text">失败 {{ ch.failCount ?? 0 }} 次</span>
									</div>
								</div>
								<el-button link type="primary" @click="toggleChannel(ch)">
									{{ ch.status === 1 ? '停用' : '恢复' }}
								</el-button>
							</div>
						</div>
						<el-empty v-else description="暂无渠道" :image-size="80" />
					</el-card>
				</el-col>
			</el-row>

			<el-row :gutter="16">
				<el-col :xs="24" :lg="8">
					<el-card shadow="never" class="block">
						<div class="block-title">Top 团队</div>
						<el-skeleton v-if="loading" :rows="4" animated />
						<div v-else-if="topTeams.length" class="rank-list">
							<div v-for="(t, i) in topTeams" :key="i" class="rank-item">
								<span class="rank-no" :class="{ top: i < 3 }">{{ i + 1 }}</span>
								<span class="rank-name">{{ t.name || t.teamName || '—' }}</span>
								<span class="rank-val">{{ formatNumber(t.requests ?? t.tokens) }}</span>
							</div>
						</div>
						<el-empty v-else description="暂无数据" :image-size="70" />
					</el-card>
				</el-col>

				<el-col :xs="24" :lg="8">
					<el-card shadow="never" class="block">
						<div class="block-title">Top 模型</div>
						<el-skeleton v-if="loading" :rows="4" animated />
						<div v-else-if="topModels.length" class="rank-list">
							<div v-for="(m, i) in topModels" :key="i" class="rank-item">
								<span class="rank-no" :class="{ top: i < 3 }">{{ i + 1 }}</span>
								<span class="rank-name mono">{{ m.name || m.modelName || '—' }}</span>
								<span class="rank-val">{{ formatNumber(m.requests ?? m.tokens) }}</span>
							</div>
						</div>
						<el-empty v-else description="暂无数据" :image-size="70" />
					</el-card>
				</el-col>

				<el-col :xs="24" :lg="8">
					<el-card shadow="never" class="block">
						<div class="block-title">配额告警</div>
						<el-skeleton v-if="loading" :rows="4" animated />
						<div v-else-if="quotaAlerts.length" class="alert-list">
							<div v-for="(q, i) in quotaAlerts" :key="i" class="alert-item">
								<div class="alert-head">
									<span class="alert-name">{{ q.name || q.keyName || '密钥 ' + q.apiKeyId }}</span>
									<span class="alert-val">{{ quotaText(q) }}</span>
								</div>
								<ai-quota-bar :value="quotaPercent(q)" />
							</div>
						</div>
						<el-empty v-else description="暂无告警" :image-size="70" />
					</el-card>
				</el-col>
			</el-row>
		</template>
	</div>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-dashboard'
});

import { computed, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Refresh } from '@element-plus/icons-vue';
import { use } from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import VChart from 'vue-echarts';
import { useCool } from '/@/cool';
import { useUsage } from '../hooks/use-usage';
import { formatNumber, channelStatusOptions } from '../index';
import AiKpiCard from '../components/kpi-card.vue';
import AiQuotaBar from '../components/quota-bar.vue';
import AiStatusTag from '../components/status-tag.vue';

use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const { service } = useCool();
const range = ref('7d');
const { loading, error, data, load } = useUsage();

function toNum(v: any) {
	const n = Number(v);
	return isFinite(n) ? n : 0;
}

const ov = computed(() => data.value || {});
const kpi = computed(() => ov.value.kpi || ov.value.summary || {});

const successRateText = computed(() => {
	const raw = kpi.value.successRate ?? kpi.value.success_rate;
	if (raw === undefined || raw === null) return '—';
	const n = toNum(raw);
	const pct = n <= 1 ? n * 100 : n;
	return `${Math.round(pct * 10) / 10}%`;
});

const rangeLabel = computed(() => ({ today: '今日', '7d': '近 7 天', month: '本月' }[range.value] || ''));

const trend = computed(() => ov.value.trend || []);
const channels = computed(() => ov.value.channelHealth || ov.value.channels || []);
const topTeams = computed(() => ov.value.topTeams || []);
const topModels = computed(() => ov.value.topModels || []);
const quotaAlerts = computed(() => ov.value.quotaAlerts || []);

const trendOption = computed(() => {
	const list = trend.value;
	const labels = list.map((t: any) => t.date ?? t.day ?? t.label ?? '');
	return {
		grid: { left: 12, right: 16, top: 40, bottom: 8, containLabel: true },
		tooltip: { trigger: 'axis' },
		legend: { data: ['调用次数', 'Tokens'], right: 8, top: 4, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
		color: ['#4165d7', '#67c23a'],
		xAxis: { type: 'category', data: labels, boundaryGap: false, axisLine: { lineStyle: { color: '#dcdfe6' } } },
		yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f0f2f5' } } },
		series: [
			{
				name: '调用次数',
				type: 'line',
				smooth: true,
				showSymbol: false,
				data: list.map((t: any) => toNum(t.requests ?? t.count ?? t.requestCount)),
				areaStyle: { opacity: 0.08 }
			},
			{
				name: 'Tokens',
				type: 'line',
				smooth: true,
				showSymbol: false,
				data: list.map((t: any) => toNum(t.totalTokens ?? t.tokens))
			}
		]
	};
});

function quotaPercent(q: any) {
	const used = toNum(q.usedTokens ?? q.used);
	const total = toNum(q.tokenQuota ?? q.total);
	if (!total) return 0;
	return Math.min(100, Math.round((used / total) * 1000) / 10);
}

function quotaText(q: any) {
	const used = toNum(q.usedTokens ?? q.used);
	const total = toNum(q.tokenQuota ?? q.total);
	return `${formatNumber(used)} / ${formatNumber(total)}`;
}

function toggleChannel(ch: any) {
	const next = ch.status === 1 ? 0 : 1;
	ElMessageBox.confirm(
		next === 0 ? `停用渠道「${ch.name || ch.id}」后将不再参与选路，确定停用？` : '确定恢复该渠道？',
		next === 0 ? '停用渠道' : '恢复渠道',
		{ type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
	)
		.then(() =>
			service.request({ url: '/admin/ai/channel/setStatus', method: 'POST', data: { id: ch.id, status: next } })
		)
		.then(() => {
			ElMessage.success('操作成功');
			reload();
		})
		.catch(() => null);
}

async function reload() {
	try {
		await load({ url: '/admin/ai/dashboard/overview', method: 'get', params: { range: range.value } });
	} catch {
		// error 已由 hook 记录
	}
}

onMounted(reload);
</script>

<style lang="scss" scoped>
.ai-dashboard {
	padding: 20px;
}

.page-head {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	margin-bottom: 16px;
	flex-wrap: wrap;
	gap: 12px;

	h2 {
		margin: 0;
		font-size: 20px;
		font-weight: 600;
	}

	.desc {
		font-size: 13px;
		color: var(--el-text-color-secondary);
	}

	.head-right {
		display: flex;
		align-items: center;
		gap: 10px;
	}
}

.kpi-row {
	margin-bottom: 16px;
}

.mid-row {
	margin-bottom: 16px;
}

.block {
	border-radius: 10px;
	height: 100%;

	.block-title {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
		font-weight: 600;
		margin-bottom: 12px;
	}

	.range-tag {
		font-weight: 400;
	}
}

.chart {
	height: 296px;
	width: 100%;
}

.health-list,
.rank-list,
.alert-list {
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.health-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 10px 12px;
	border: 1px solid var(--el-border-color-lighter);
	border-radius: 8px;

	.health-name {
		font-weight: 500;
		margin-bottom: 6px;
	}

	.health-meta {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.meta-text {
		font-size: 12px;
		color: var(--el-text-color-secondary);
	}
}

.rank-item {
	display: flex;
	align-items: center;
	gap: 10px;

	.rank-no {
		width: 22px;
		height: 22px;
		line-height: 22px;
		text-align: center;
		border-radius: 6px;
		font-size: 12px;
		background: var(--el-fill-color-light);
		color: var(--el-text-color-secondary);
		flex-shrink: 0;

		&.top {
			background: var(--el-color-primary-light-9);
			color: var(--el-color-primary);
			font-weight: 600;
		}
	}

	.rank-name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;

		&.mono {
			font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
			font-size: 13px;
		}
	}

	.rank-val {
		font-variant-numeric: tabular-nums;
		color: var(--el-text-color-secondary);
		font-size: 13px;
	}
}

.alert-item {
	.alert-head {
		display: flex;
		justify-content: space-between;
		font-size: 13px;
		margin-bottom: 6px;
	}

	.alert-name {
		font-weight: 500;
	}

	.alert-val {
		font-variant-numeric: tabular-nums;
		color: var(--el-text-color-secondary);
	}
}

.mr4 {
	margin-right: 4px;
}
</style>
