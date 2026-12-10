<template>
	<div class="p-3">
		<el-card shadow="never">
			<div class="tabs">
				<el-radio-group v-model="activeStatus" @change="reload">
					<el-radio-button
						v-for="tab in tabs"
						:key="tab.value"
						:value="tab.value"
					>
						{{ tab.label }}
						<el-badge
							v-if="counts[tab.value]"
							:value="counts[tab.value]"
							:max="99"
							class="tab-badge"
						/>
					</el-radio-button>
				</el-radio-group>
			</div>

			<div v-if="siteStats.length" class="site-stats">
				<span class="muted">{{ $t('按站点：') }}</span>
				<el-tag
					v-for="s in siteStats"
					:key="s.siteId"
					size="small"
					effect="plain"
					class="site-tag"
				>
					{{ s.siteName }} · {{ $t('待审') }} {{ s.counts[REVIEW_STATUS.PENDING] || 0 }}
					/ {{ $t('已发布') }} {{ s.counts[REVIEW_STATUS.PUBLISHED] || 0 }}
					/ {{ $t('已下线') }} {{ s.counts[REVIEW_STATUS.OFFLINE] || 0 }}
				</el-tag>
			</div>

			<div class="toolbar">
				<el-select
					v-model="query.siteId"
					clearable
					:placeholder="$t('站点')"
					style="width: 160px"
					@change="reload"
				>
					<el-option v-for="s in sites" :key="s.id" :label="s.name" :value="s.id" />
				</el-select>
				<el-input
					v-model="query.keyWord"
					:placeholder="$t('搜索标题 / 摘要')"
					clearable
					style="width: 240px"
					@keyup.enter="reload"
					@clear="reload"
				/>
				<el-button type="primary" @click="reload">{{ $t('查询') }}</el-button>
				<cl-flex1 />
				<template v-if="activeStatus === REVIEW_STATUS.PENDING">
					<el-button
						type="success"
						:disabled="!selection.length"
						@click="batch('approve')"
					>
						{{ $t('批量通过') }}{{ selection.length ? `（${selection.length}）` : '' }}
					</el-button>
					<el-button
						type="danger"
						:disabled="!selection.length"
						@click="openReject()"
					>
						{{ $t('批量驳回') }}{{ selection.length ? `（${selection.length}）` : '' }}
					</el-button>
				</template>
				<template v-else-if="activeStatus === REVIEW_STATUS.PUBLISHED">
					<el-button
						type="warning"
						:disabled="!selection.length"
						@click="batch('offline')"
					>
						{{ $t('批量下线') }}{{ selection.length ? `（${selection.length}）` : '' }}
					</el-button>
				</template>
			</div>

			<el-table
				v-loading="loading"
				:data="list"
				border
				@selection-change="onSelectionChange"
			>
				<el-table-column type="selection" width="52" :selectable="canReview" />
				<el-table-column prop="title" :label="$t('标题')" min-width="220">
					<template #default="{ row }">
						<el-link type="primary" :underline="false" @click="openHistory(row)">
							{{ row.title || $t('（无标题）') }}
						</el-link>
					</template>
				</el-table-column>
				<el-table-column prop="channelName" :label="$t('栏目')" width="140">
					<template #default="{ row }">
						{{ row.channelName || (row.channelId ? `#${row.channelId}` : '—') }}
					</template>
				</el-table-column>
				<el-table-column :label="$t('状态')" width="110">
					<template #default="{ row }">
						<el-tag :type="statusTag(row.status)" size="small">
							{{ statusMap[row.status] || row.status }}
						</el-tag>
					</template>
				</el-table-column>
				<el-table-column prop="reviewRemark" :label="$t('审核备注')" min-width="180">
					<template #default="{ row }">
						{{ row.reviewRemark || '—' }}
					</template>
				</el-table-column>
				<el-table-column prop="updateTime" :label="$t('最近更新')" width="170" />
				<el-table-column :label="$t('操作')" width="180" fixed="right">
					<template #default="{ row }">
						<template v-if="row.status === REVIEW_STATUS.PENDING">
							<el-button link type="success" @click="batch('approve', [row.id])">
								通过
							</el-button>
							<el-button link type="danger" @click="openReject([row.id])">
								驳回
							</el-button>
						</template>
						<span v-else class="muted">—</span>
					</template>
				</el-table-column>
			</el-table>

			<div class="pager">
				<el-pagination
					v-model:current-page="query.page"
					v-model:page-size="query.size"
					:page-sizes="[10, 20, 50]"
					:total="total"
					layout="total, sizes, prev, pager, next"
					@current-change="load"
					@size-change="reload"
				/>
			</div>
		</el-card>

		<el-drawer v-model="historyVisible" :title="$t('审核历史')" size="420px">
			<div v-loading="historyLoading">
				<el-empty v-if="!history.length" :description="$t('暂无审核记录')" />
				<el-timeline v-else>
					<el-timeline-item
						v-for="h in history"
						:key="h.id"
						:timestamp="`v${h.version} · ${h.createTime}`"
						:type="historyType(h.action)"
					>
						<div class="history-action">{{ actionMap[h.action] || h.action }}</div>
						<div v-if="h.remark" class="history-remark">{{ h.remark }}</div>
					</el-timeline-item>
				</el-timeline>
			</div>
		</el-drawer>

		<el-dialog v-model="rejectVisible" :title="$t('驳回审核')" width="480px">
			<el-form label-width="80px">
				<el-form-item :label="$t('驳回原因')" required>
					<el-input
						v-model="rejectRemark"
						type="textarea"
						:rows="4"
						maxlength="200"
						show-word-limit
						placeholder="请填写驳回原因，作者会在文章详情里看到"
					/>
				</el-form-item>
			</el-form>
			<template #footer>
				<el-button @click="rejectVisible = false">{{ $t('取消') }}</el-button>
				<el-button type="danger" :disabled="!rejectRemark.trim()" @click="confirmReject">
					确认驳回
				</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-review' });

import { computed, onMounted, reactive, ref } from 'vue';
import { t } from '/@/plugins/i18n';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCool } from '/@/cool';

const { service } = useCool();
const api = (service as any).cms.article;

/** 状态与后端 CMS_ARTICLE_STATUS 对齐 */
const REVIEW_STATUS = {
	PENDING: 1,
	PUBLISHED: 2,
	OFFLINE: 3,
	REJECTED: 4
};

const STATUS_KEYS: Record<number, string> = {
	0: '草稿',
	1: '待审核',
	2: '已发布',
	3: '已下线',
	4: '已驳回',
	5: '定时待发布',
	6: '定时待下线'
};

const statusMap = computed<Record<number, string>>(() => {
	const out: Record<number, string> = {};
	for (const k of Object.keys(STATUS_KEYS)) {
		out[Number(k)] = t(STATUS_KEYS[Number(k)]);
	}
	return out;
});

const tabs = computed(() => [
	{ label: t('待审核'), value: REVIEW_STATUS.PENDING },
	{ label: t('已驳回'), value: REVIEW_STATUS.REJECTED },
	{ label: t('已发布'), value: REVIEW_STATUS.PUBLISHED },
	{ label: t('已下线'), value: REVIEW_STATUS.OFFLINE }
]);

const activeStatus = ref<number>(REVIEW_STATUS.PENDING);
const loading = ref(false);
const list = ref<any[]>([]);
const total = ref(0);
const counts = ref<Record<number, number>>({});
const selection = ref<any[]>([]);
const sites = ref<any[]>([]);

const query = reactive<{
	siteId?: number;
	keyWord: string;
	page: number;
	size: number;
}>({
	siteId: undefined,
	keyWord: '',
	page: 1,
	size: 20
});

const historyVisible = ref(false);
const historyLoading = ref(false);
const history = ref<any[]>([]);

const ACTION_KEYS: Record<string, string> = {
	save: '保存',
	submit: '提交审核',
	approve: '审核通过',
	reject: '审核驳回',
	offline: '下线',
	rollback: '回滚版本'
};

const actionMap = computed<Record<string, string>>(() => {
	const out: Record<string, string> = {};
	for (const k of Object.keys(ACTION_KEYS)) {
		out[k] = t(ACTION_KEYS[k]);
	}
	return out;
});

const siteStats = ref<any[]>([]);

const rejectVisible = ref(false);
const rejectRemark = ref('');
const rejectTargets = ref<number[]>([]);

function statusTag(status: number) {
	if (status === REVIEW_STATUS.PUBLISHED) return 'success';
	if (status === REVIEW_STATUS.REJECTED) return 'danger';
	if (status === REVIEW_STATUS.OFFLINE) return 'info';
	if (status === REVIEW_STATUS.PENDING) return 'warning';
	return '';
}

function canReview(row: any) {
	if (activeStatus.value === REVIEW_STATUS.PUBLISHED) {
		return row.status === REVIEW_STATUS.PUBLISHED;
	}
	return row.status === REVIEW_STATUS.PENDING;
}

function onSelectionChange(rows: any[]) {
	selection.value = rows;
}

async function loadStats() {
	const res = await api.stats({});
	// 后端返回 { total: {状态: 数量}, bySite: [{siteId, siteName, counts}] }
	counts.value = (res && res.total) || {};
	siteStats.value = (res && res.bySite) || [];
}

async function load() {
	loading.value = true;
	try {
		const res = await api.queue({
			page: query.page,
			size: query.size,
			status: activeStatus.value,
			siteId: query.siteId,
			keyWord: query.keyWord || undefined
		});
		list.value = res?.list || [];
		total.value = res?.pagination?.total || 0;
	} finally {
		loading.value = false;
	}
}

function reload() {
	query.page = 1;
	load();
}

async function submit(ids: number[], action: string, remark?: string) {
	const res = await api.batch({
		ids,
		action,
		payload: remark ? { reviewRemark: remark } : {}
	});
	const ok = res?.success || 0;
	const failed = res?.failed || [];
	if (failed.length) {
		ElMessage.warning(
			t('成功 {ok} 条，失败 {n} 条：{detail}', {
				ok: String(ok),
				n: String(failed.length),
				detail: failed.map((f: any) => `#${f.id} ${f.message}`).join('；')
			})
		);
	} else {
		ElMessage.success(t('已处理 {n} 条', { n: String(ok) }));
	}
	selection.value = [];
	await Promise.all([load(), loadStats()]);
}

async function batch(action: string, ids?: number[]) {
	const targets = ids || selection.value.map(row => row.id);
	if (!targets.length) return;
	if (action === 'approve') {
		await ElMessageBox.confirm(
			t('确认通过所选 {n} 篇文章并立即发布？', { n: String(targets.length) }),
			t('批量通过'),
			{ type: 'warning' }
		);
		await submit(targets, 'approve', t('审核通过'));
	}
}

function historyType(action: string) {
	if (action === 'approve') return 'success';
	if (action === 'reject') return 'danger';
	if (action === 'offline') return 'warning';
	return 'primary';
}

async function openHistory(row: any) {
	historyVisible.value = true;
	historyLoading.value = true;
	history.value = [];
	try {
		history.value = (await api.versions({ id: row.id })) || [];
	} finally {
		historyLoading.value = false;
	}
}

function openReject(ids?: number[]) {
	rejectTargets.value = ids || selection.value.map(row => row.id);
	if (!rejectTargets.value.length) return;
	rejectRemark.value = '';
	rejectVisible.value = true;
}

async function confirmReject() {
	const remark = rejectRemark.value.trim();
	if (!remark) return;
	rejectVisible.value = false;
	await submit(rejectTargets.value, 'reject', remark);
}

onMounted(async () => {
	try {
		sites.value = (await (service as any).cms.site.list({})) || [];
	} catch {
		sites.value = [];
	}
	await Promise.all([load(), loadStats()]);
});
</script>

<style lang="scss" scoped>
.tabs {
	margin-bottom: 14px;
}

.site-stats {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin-bottom: 12px;
}

.site-tag {
	font-family: inherit;
}

.tab-badge {
	margin-left: 6px;

	:deep(.el-badge__content) {
		position: static;
		transform: none;
	}
}

.toolbar {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 14px;
	flex-wrap: wrap;
}

.muted {
	color: var(--el-text-color-placeholder);
}

.history-action {
	font-size: 14px;
	color: var(--el-text-color-primary);
}

.history-remark {
	margin-top: 4px;
	font-size: 13px;
	color: var(--el-text-color-regular);
	white-space: pre-wrap;
}

.pager {
	display: flex;
	justify-content: flex-end;
	margin-top: 14px;
}
</style>