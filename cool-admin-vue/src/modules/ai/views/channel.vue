<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索渠道名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
				<template #column-apiKeyPrefix="{ scope }">
					<span class="cell-mono">{{ scope.row.apiKeyPrefix ? scope.row.apiKeyPrefix + '••••••' : '未配置' }}</span>
				</template>
				<template #column-models="{ scope }">
					<ai-collapse-tags :items="parseJson(scope.row.models, [])" empty-text="全部" />
				</template>
				<template #column-status="{ scope }">
					<ai-status-tag :value="scope.row.status" :options="channelStatusOptions" />
				</template>
				<template #column-usedTokens="{ scope }">
					<span v-if="meterOf(scope.row).usedTokens != null" class="cell-mono">
						{{ formatNumber(meterOf(scope.row).usedTokens) }}
					</span>
					<span v-else class="quota-empty">—</span>
				</template>
				<template #column-remainSummary="{ scope }">
					<div
						v-if="meterOf(scope.row).remainSummary"
						class="quota-cell"
						@click="openMeter(scope.row)"
					>
						<span class="quota-summary" :title="meterOf(scope.row).remainSummary">
							{{ meterOf(scope.row).remainSummary }}
						</span>
						<el-button link type="primary" size="small">明细</el-button>
					</div>
					<span v-else class="quota-empty">—</span>
				</template>
			</cl-table>
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<el-dialog
			v-model="meterVisible"
			:title="meterTitle"
			width="720px"
			destroy-on-close
		>
			<div v-if="meterDetail" class="meter-detail">
				<div class="meter-kpi">
					<div class="kpi">
						<div class="kpi-label">周期已用 Tokens</div>
						<div class="kpi-val">{{ formatNumber(meterDetail.usedTokens || 0) }}</div>
						<div class="kpi-sub">
							Prompt {{ formatNumber(meterDetail.usage?.input || 0) }}
							· Completion {{ formatNumber(meterDetail.usage?.output || 0) }}
							· {{ meterDetail.usage?.period || '—' }}
						</div>
					</div>
					<div class="kpi">
						<div class="kpi-label">剩余额度</div>
						<div class="kpi-val remain">{{ meterDetail.remainSummary || '—' }}</div>
						<div class="kpi-sub">同步于 {{ meterDetail.syncedAt || '—' }}</div>
					</div>
				</div>

				<div class="meter-block-title">账户剩余</div>
				<el-table :data="meterAccounts" size="small" border empty-text="暂无账户额度">
					<el-table-column label="账户" min-width="160">
						<template #default="{ row }">{{ row.label }}</template>
					</el-table-column>
					<el-table-column label="窗口" min-width="120" prop="window" />
					<el-table-column label="已用" width="120" align="right">
						<template #default="{ row }">{{ row.usedText }}</template>
					</el-table-column>
					<el-table-column label="剩余" width="140" align="right">
						<template #default="{ row }">{{ row.remainText }}</template>
					</el-table-column>
				</el-table>

				<div class="meter-block-title">模型用量（Tokens）</div>
				<el-table :data="meterModels" size="small" border max-height="280" empty-text="暂无模型用量">
					<el-table-column label="模型" min-width="200" show-overflow-tooltip>
						<template #default="{ row }">{{ row.name || row.id }}</template>
					</el-table-column>
					<el-table-column label="调用" width="90" align="right">
						<template #default="{ row }">{{ formatNumber(row.calls) }}</template>
					</el-table-column>
					<el-table-column label="Prompt" width="110" align="right">
						<template #default="{ row }">{{ formatNumber(row.input) }}</template>
					</el-table-column>
					<el-table-column label="Completion" width="120" align="right">
						<template #default="{ row }">{{ formatNumber(row.output) }}</template>
					</el-table-column>
					<el-table-column label="总 Tokens" width="120" align="right">
						<template #default="{ row }">{{ formatNumber(row.totalTokens) }}</template>
					</el-table-column>
				</el-table>
			</div>
		</el-dialog>

		<cl-upsert ref="Upsert">
			<!-- 模型配置面板：填好地址与 Key 后一键拉取上游模型，逐行勾选并指定类型 -->
			<template #slot-models="{ scope }">
				<div class="model-config" :class="{ 'is-flash': pullFlash }">
					<div class="mc-head">
						<el-tooltip :disabled="canPull(scope)" content="请先填写接入地址与 API Key" placement="top">
							<span>
								<el-button
									type="primary"
									plain
									size="small"
									:loading="pullLoading"
									:disabled="!canPull(scope)"
									@click="onPullModels(scope)"
								>
									{{ pullLoading ? '拉取中…' : '拉取模型' }}
								</el-button>
							</span>
						</el-tooltip>
						<span class="mc-tip">
							{{ canPull(scope) ? '填好接入地址与 Key 后拉取，勾选即选' : '请先填写接入地址与 API Key' }}
						</span>
						<cl-flex1 />
						<span class="mc-count">已选 {{ selectedCount }} 个</span>
					</div>

					<!-- 失败态 -->
					<div v-if="pullError" class="mc-body">
						<el-alert type="error" :closable="false" show-icon :title="'拉取失败：' + pullError">
							<div class="mc-alert-op">
								<el-button link type="primary" @click="onPullModels(scope)">重试</el-button>
							</div>
						</el-alert>
					</div>

					<!-- 加载态 -->
					<div v-else-if="pullLoading" v-loading="true" class="mc-body mc-loading" element-loading-text="正在拉取上游模型…">
						<div class="mc-loading-ph"></div>
					</div>

					<!-- 空态 -->
					<div v-else-if="!modelRows.length" class="mc-body">
						<el-empty :image-size="54" description="尚未拉取，请填写 Key 后点击「拉取模型」" />
					</div>

					<!-- 成功态 -->
					<div v-else class="mc-body">
						<div class="mc-tools">
							<el-button link type="primary" @click="selectAll(true)">全选</el-button>
							<span class="mc-divider">/</span>
							<el-button link type="primary" @click="selectAll(false)">清空</el-button>
							<cl-flex1 />
							<span class="mc-count">已选 {{ selectedCount }}/{{ modelRows.length }}</span>
						</div>
						<el-table :data="modelRows" size="small" border max-height="260" row-key="name">
							<el-table-column width="48" align="center">
								<template #default="{ row }">
									<el-checkbox v-model="row.checked" @change="onRowCheck" />
								</template>
							</el-table-column>
							<el-table-column label="模型名" min-width="240">
								<template #default="{ row }">
									<span class="cell-mono">{{ row.name }}</span>
								</template>
							</el-table-column>
							<el-table-column label="类型" width="200">
								<template #default="{ row }">
									<el-select v-model="row.capability" size="small" :disabled="!row.checked" placeholder="选择类型">
										<el-option v-for="o in capabilityOptions" :key="o.value" :label="o.label" :value="o.value" />
									</el-select>
								</template>
							</el-table-column>
							<el-table-column label="状态" width="110" align="center">
								<template #default="{ row }">
									<el-tag :type="row.checked ? 'success' : 'info'" size="small" effect="plain">
										{{ row.checked ? '已选' : '未选' }}
									</el-tag>
								</template>
							</el-table-column>
						</el-table>
					</div>
				</div>
			</template>
		</cl-upsert>
	</cl-crud>
</template>

<script lang="ts" setup>
defineOptions({
	name: 'ai-channel'
});

import { computed, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import {
	useAiService,
	fetchAiList,
	channelStatusOptions,
	capabilityOptions,
	parseJson,
	formatNumber
} from '../index';
import AiStatusTag from '../components/status-tag.vue';
import AiCollapseTags from '../components/collapse-tags.vue';

interface ModelRow {
	name: string;
	capability: string;
	checked: boolean;
}

const { service } = useCool();

const meterVisible = ref(false);
const meterRow = ref<any>(null);

/** 解析渠道额度快照 */
function meterOf(row: any) {
	const snap = parseJson<any>(row?.quotaSnapshot, null);
	if (snap && typeof snap === 'object') {
		return {
			usedTokens:
				snap.usedTokens != null
					? Number(snap.usedTokens)
					: snap.usage?.totalTokens != null
						? Number(snap.usage.totalTokens)
						: null,
			remainSummary: snap.remainSummary || row?.quotaSummary || '',
			usage: snap.usage || null,
			models: Array.isArray(snap.models) ? snap.models : [],
			quotas: Array.isArray(snap.quotas) ? snap.quotas : [],
			syncedAt: snap.syncedAt || row?.quotaSyncTime || ''
		};
	}
	// 无快照时尽力从摘要识别
	return {
		usedTokens: null,
		remainSummary: row?.quotaSummary || '',
		usage: null,
		models: [],
		quotas: [],
		syncedAt: row?.quotaSyncTime || ''
	};
}

function openMeter(row: any) {
	meterRow.value = row;
	meterVisible.value = true;
}

const meterDetail = computed(() => (meterRow.value ? meterOf(meterRow.value) : null));
const meterTitle = computed(() =>
	meterRow.value ? `用量明细 · ${meterRow.value.name || ''}` : '用量明细'
);

const meterAccounts = computed(() => {
	const quotas = meterDetail.value?.quotas || [];
	const rows: any[] = [];
	for (const q of quotas) {
		const label = [q.name || q.provider, q.user].filter(Boolean).join(' ') || '账户';
		const wins = Array.isArray(q.windows) && q.windows.length ? q.windows : [null];
		for (const w of wins) {
			if (!w) {
				rows.push({
					label,
					window: '—',
					usedText: '—',
					remainText: q.balance ? `余额 ${q.balance}` : '—'
				});
				continue;
			}
			let usedText = '—';
			let remainText = '—';
			if (w.unlimited) {
				usedText = '—';
				remainText = '不限';
			} else if (w.usedAmount != null && w.limitAmount != null) {
				usedText = `${formatNumber(w.usedAmount)}${w.unit ? ' ' + w.unit : ''}`;
				remainText = `${formatNumber(w.remainAmount ?? Math.max(0, w.limitAmount - w.usedAmount))} / ${formatNumber(w.limitAmount)}`;
			} else if (w.display) {
				usedText = w.display;
				remainText =
					w.remaining != null ? `剩余 ${Math.round(Number(w.remaining))}%` : w.display;
			} else if (w.used != null || w.remaining != null) {
				usedText = w.used != null ? `已用 ${Math.round(Number(w.used))}%` : '—';
				remainText = w.remaining != null ? `剩余 ${Math.round(Number(w.remaining))}%` : '—';
			}
			rows.push({ label, window: w.name || '额度', usedText, remainText });
		}
	}
	return rows;
});

const meterModels = computed(() => meterDetail.value?.models || []);

/** 模型名 → 能力（来自 ai_model 目录，用于编辑回显） */
const modelCapabilityMap = ref<Record<string, string>>({});
/** 模型名 → ai_model 主键（保存时回写 capability 用） */
const modelIdMap = ref<Record<string, number>>({});

const modelRows = ref<ModelRow[]>([]);
const pullLoading = ref(false);
const pullError = ref('');
const pullFlash = ref(false);

/** 已勾选数量 */
const selectedCount = ref(0);

onMounted(loadModelDict);

async function loadModelDict() {
	try {
		const list = await fetchAiList('model');
		const cap: Record<string, string> = {};
		const idMap: Record<string, number> = {};
		(list || []).forEach((m: any) => {
			if (!m || !m.name) return;
			cap[m.name] = m.capability || 'chat';
			idMap[m.name] = Number(m.id);
		});
		modelCapabilityMap.value = cap;
		modelIdMap.value = idMap;
	} catch {
		// 目录加载失败不阻塞，回显退化为默认 chat
	}
}

/** 是否可拉取：编辑态用已存 Key，新建态需地址 + Key */
function canPull(scope: any) {
	if (scope?.id) return true;
	return !!(scope?.baseUrl && String(scope.baseUrl).trim() && scope?.apiKey && String(scope.apiKey).trim());
}

function onRowCheck() {
	selectedCount.value = modelRows.value.filter(r => r.checked).length;
}

function selectAll(checked: boolean) {
	modelRows.value.forEach(r => (r.checked = checked));
	onRowCheck();
}

/** 从已存 models 构建行（编辑回显） */
function buildRowsFromModels(models: any) {
	const names: string[] = parseJson<string[]>(models, []);
	modelRows.value = names.map(name => ({
		name,
		capability: modelCapabilityMap.value[name] || 'chat',
		checked: true
	}));
	onRowCheck();
}

/** 拉取上游模型（新建态传 baseUrl+apiKey；编辑态传 channelId 复用密文 Key） */
async function onPullModels(scope: any) {
	pullError.value = '';
	if (!canPull(scope)) {
		ElMessage.warning('请先填写接入地址与 API Key');
		return;
	}
	const isEdit = !!scope?.id;
	const data = isEdit
		? { channelId: scope.id }
		: { baseUrl: String(scope.baseUrl || '').trim(), apiKey: String(scope.apiKey || '').trim() };

	pullLoading.value = true;
	try {
		const res: any = await service.request({
			url: '/admin/ai/channel/pullModels',
			method: 'POST',
			data
		});
		const list: any[] = res?.list || [];
		// 保留此前已勾选项
		const prevChecked = new Set(modelRows.value.filter(r => r.checked).map(r => r.name));
		modelRows.value = list.map(item => {
			const name = item.name || item.id;
			return {
				name,
				capability: item.capability || modelCapabilityMap.value[name] || 'chat',
				checked: prevChecked.has(name)
			};
		});
		onRowCheck();
		// 拉取会幂等 upsert ai_model，刷新目录拿到主键与能力，供回写 capability 用
		await loadModelDict();
		if (!list.length) {
			ElMessage.warning('该 Key 下没有可用模型');
		} else {
			ElMessage.success(`拉取成功，共 ${list.length} 个模型`);
			// 成功一次性闪示
			pullFlash.value = true;
			setTimeout(() => (pullFlash.value = false), 600);
		}
	} catch (e: any) {
		pullError.value = e?.message || e?.msg || '拉取上游模型失败';
	} finally {
		pullLoading.value = false;
	}
}

/** 保存时把每行选中的能力回写到 ai_model（best-effort，不阻塞渠道保存） */
async function persistCapabilities(rows: ModelRow[]) {
	for (const r of rows) {
		const id = modelIdMap.value[r.name];
		if (!id || !r.capability) continue;
		if (modelCapabilityMap.value[r.name] === r.capability) continue;
		try {
			await service.request({
				url: '/admin/ai/model/update',
				method: 'POST',
				data: { id, name: r.name, capability: r.capability }
			});
			modelCapabilityMap.value[r.name] = r.capability;
		} catch {
			// 能力回写失败不影响渠道保存
		}
	}
}

// 测试连通（成功时附带上游用量/剩余额度，若厂商支持）
function onTest(row: any) {
	const loading = ElMessage({ message: '正在测试连通…', duration: 0, type: 'info' });
	service
		.request({ url: '/admin/ai/channel/test', method: 'POST', data: { id: row.id } })
		.then((res: any) => {
			loading.close();
			if (res?.ok) {
				const meter = res.meter;
				const parts = [`连通正常，耗时 ${res.latencyMs}ms`];
				if (meter?.usedTokens != null) {
					parts.push(`已用 Tokens ${formatNumber(meter.usedTokens)}`);
				}
				if (meter?.remainSummary) {
					parts.push(`剩余 ${meter.remainSummary}`);
				}
				ElMessage.success({ message: parts.join('\n'), duration: 5000, showClose: true });
			} else {
				ElMessage.error(`连通失败：${res?.error || '未知错误'}`);
			}
			Crud.value?.refresh();
		})
		.catch(() => loading.close());
}

// 同步上游剩余额度
function onSyncQuota(row: any) {
	const loading = ElMessage({ message: '正在同步剩余额度…', duration: 0, type: 'info' });
	service
		.request({ url: '/admin/ai/channel/syncQuota', method: 'POST', data: { id: row.id } })
		.then((res: any) => {
			loading.close();
			if (res?.ok) {
				ElMessage.success(res.summary ? `已同步：${res.summary}` : '已同步剩余额度');
			} else {
				ElMessage.warning(res?.error || '该上游暂不支持剩余额度');
			}
			Crud.value?.refresh();
		})
		.catch(() => loading.close());
}

// 停用 / 启用
function onToggle(row: any) {
	const next = row.status === 1 ? 0 : 1;
	ElMessageBox.confirm(
		next === 0 ? '停用后该渠道将不再参与选路，确定停用？' : '确定启用该渠道？',
		next === 0 ? '停用渠道' : '启用渠道',
		{ type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
	)
		.then(() => {
			return service.request({
				url: '/admin/ai/channel/setStatus',
				method: 'POST',
				data: { id: row.id, status: next }
			});
		})
		.then(() => {
			ElMessage.success('操作成功');
			Crud.value?.refresh();
		})
		.catch(() => null);
}

const Crud = useCrud({ service: useAiService('channel') }, app => {
	app.refresh();
});

const Table = useTable({
	columns: [
		{ type: 'selection', width: 60 },
		{ label: '渠道名称', prop: 'name', minWidth: 150 },
		{ label: '接入地址', prop: 'baseUrl', minWidth: 200, showOverflowTooltip: true },
		{ label: 'API Key', prop: 'apiKeyPrefix', minWidth: 160 },
		{ label: '支持模型', prop: 'models', minWidth: 200 },
		{ label: '权重', prop: 'weight', width: 90, align: 'right' },
		{ label: '优先级', prop: 'priority', width: 90, align: 'right' },
		{ label: '状态', prop: 'status', width: 120 },
		{ label: '已用 Tokens', prop: 'usedTokens', width: 130, align: 'right' },
		{ label: '剩余额度', prop: 'remainSummary', minWidth: 240 },
		{ label: '最近检测', prop: 'lastCheckTime', minWidth: 170 },
		{
			type: 'op',
			width: 300,
			buttons: [
				'edit',
				{
					label: '测试',
					type: 'primary',
					onClick({ scope }: any) {
						onTest(scope.row);
					}
				},
				{
					label: '同步额度',
					type: 'success',
					onClick({ scope }: any) {
						onSyncQuota(scope.row);
					}
				},
				{
					label: '停用/启用',
					type: 'warning',
					onClick({ scope }: any) {
						onToggle(scope.row);
					}
				},
				'delete'
			]
		}
	]
});

const Upsert = useUpsert({
	dialog: { width: 'min(880px, 94vw)' },
	props: { labelWidth: '110px' },
	onOpen() {
		// 每次打开先重置拉取态
		modelRows.value = [];
		pullError.value = '';
		pullLoading.value = false;
		pullFlash.value = false;
		onRowCheck();
	},
	onOpened(data: any) {
		// 编辑回显：已存模型出现在清单并默认勾选
		buildRowsFromModels(data?.models);
	},
	async onSubmit(data: any, { next }: any) {
		const checked = modelRows.value.filter(r => r.checked);
		// 选中模型的模型名作为渠道 models（空表示全部模型）
		const payload = { ...data, models: checked.map(r => r.name) };
		const res = await next(payload);
		// 渠道保存后，把逐行选择的能力回写 ai_model（失败不阻塞）
		await persistCapabilities(checked);
		return res;
	},
	items: [
		{
			label: '渠道名称',
			prop: 'name',
			required: true,
			component: { name: 'el-input', props: { maxlength: 100 } }
		},
		{
			label: '接入地址',
			prop: 'baseUrl',
			required: true,
			component: { name: 'el-input', props: { maxlength: 255, placeholder: '如 https://api.deepseek.com' } }
		},
		{
			label: 'API Key',
			prop: 'apiKey',
			component: {
				name: 'el-input',
				props: { type: 'password', showPassword: true, maxlength: 255, placeholder: '编辑时留空表示不修改' }
			}
		},
		{
			label: '模型配置',
			prop: 'models',
			component: { name: 'slot-models' }
		},
		{
			label: '权重',
			prop: 'weight',
			value: 100,
			component: { name: 'el-input-number', props: { min: 0, max: 10000 } }
		},
		{
			label: '优先级',
			prop: 'priority',
			value: 0,
			component: { name: 'el-input-number', props: { min: 0, max: 10000 } }
		},
		{
			label: '超时(ms)',
			prop: 'timeout',
			value: 60000,
			component: { name: 'el-input-number', props: { min: 1000, max: 600000, step: 1000 } }
		},
		{
			label: '状态',
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: channelStatusOptions } }
		},
		{
			label: '扩展配置',
			prop: 'extraConfig',
			component: {
				name: 'el-input',
				props: { type: 'textarea', rows: 3, placeholder: 'JSON 字符串，可留空' }
			}
		}
	]
});
</script>

<style lang="scss" scoped>
.cell-mono {
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: 13px;
}

.quota-cell {
	display: flex;
	align-items: center;
	gap: 6px;
	cursor: pointer;
	min-width: 0;
}

.quota-summary {
	display: inline-block;
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 12px;
	color: var(--el-text-color-regular);
}

.quota-empty {
	color: var(--el-text-color-placeholder);
}

.meter-detail {
	.meter-kpi {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		margin-bottom: 16px;
	}

	.kpi {
		border: 1px solid var(--el-border-color-lighter);
		border-radius: 8px;
		padding: 12px 14px;
		background: var(--el-fill-color-blank);
	}

	.kpi-label {
		font-size: 12px;
		color: var(--el-text-color-secondary);
	}

	.kpi-val {
		margin-top: 4px;
		font-size: 20px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		word-break: break-all;
	}

	.kpi-val.remain {
		font-size: 13px;
		font-weight: 500;
		line-height: 1.45;
	}

	.kpi-sub {
		margin-top: 4px;
		font-size: 12px;
		color: var(--el-text-color-placeholder);
	}

	.meter-block-title {
		margin: 14px 0 8px;
		font-size: 14px;
		font-weight: 600;
	}
}

.model-config {
	background: var(--el-fill-color-lighter);
	border: 1px dashed var(--el-border-color);
	border-radius: 8px;
	padding: 12px;
	transition: background-color 0.6s ease;
}

.model-config.is-flash {
	background: var(--el-color-success-light-9);
}

.mc-head {
	display: flex;
	align-items: center;
	gap: 8px;
}

.mc-tip {
	font-size: 12px;
	color: var(--el-text-color-secondary);
}

.mc-count {
	font-size: 12px;
	color: var(--el-text-color-regular);
	font-variant-numeric: tabular-nums;
}

.mc-body {
	margin-top: 10px;
}

.mc-loading-ph {
	min-height: 96px;
}

.mc-alert-op {
	margin-top: 4px;
}

.mc-tools {
	display: flex;
	align-items: center;
	gap: 4px;
	margin-bottom: 6px;
}

.mc-divider {
	color: var(--el-border-color);
	font-size: 12px;
}
</style>
