<template>
	<div class="p-3">
		<el-card shadow="never">
			<div class="toolbar">
				<el-select
					v-model="query.siteId"
					clearable
					placeholder="目标站点"
					style="width: 180px"
					@change="reload"
				>
					<el-option v-for="s in sites" :key="s.id" :label="s.name" :value="s.id" />
				</el-select>
				<el-select
					v-model="query.status"
					clearable
					placeholder="分发状态"
					style="width: 160px"
					@change="reload"
				>
					<el-option
						v-for="(label, value) in statusMap"
						:key="value"
						:label="label"
						:value="Number(value)"
					/>
				</el-select>
				<el-input
					v-model="query.keyword"
					placeholder="搜索文章标题 / slug"
					clearable
					style="width: 240px"
					@keyup.enter="reload"
					@clear="reload"
				/>
				<el-button type="primary" @click="reload">查询</el-button>
				<el-button @click="reset">重置</el-button>
				<cl-flex1 />
				<span class="hint">共 {{ total }} 条分发记录</span>
			</div>

			<el-table v-loading="loading" :data="list" border>
				<el-table-column prop="title" label="文章标题" min-width="220">
					<template #default="{ row }">
						<span>{{ row.title || '（无标题）' }}</span>
						<span v-if="row.slug" class="slug">/{{ row.slug }}</span>
					</template>
				</el-table-column>
				<el-table-column prop="sourceSiteName" label="来源站点" width="140">
					<template #default="{ row }">
						{{ row.sourceSiteName || `#${row.sourceSiteId ?? '-'}` }}
					</template>
				</el-table-column>
				<el-table-column prop="siteName" label="目标站点" width="140">
					<template #default="{ row }">
						{{ row.siteName || `#${row.siteId}` }}
					</template>
				</el-table-column>
				<el-table-column prop="channelId" label="目标栏目" width="110">
					<template #default="{ row }">
						{{ row.channelId ? `#${row.channelId}` : '—' }}
					</template>
				</el-table-column>
				<el-table-column label="分发状态" width="120">
					<template #default="{ row }">
						<el-tag :type="statusTag(row.status)" size="small">
							{{ statusMap[row.status] || row.status }}
						</el-tag>
					</template>
				</el-table-column>
				<el-table-column label="文章状态" width="110">
					<template #default="{ row }">
						{{ articleStatusMap[row.articleStatus] || row.articleStatus }}
					</template>
				</el-table-column>
				<el-table-column prop="publishedAt" label="分发发布时间" width="170">
					<template #default="{ row }">
						{{ row.publishedAt || '—' }}
					</template>
				</el-table-column>
				<el-table-column prop="createTime" label="记录时间" width="170" />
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
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-distribution' });

import { onMounted, reactive, ref } from 'vue';
import { useCool } from '/@/cool';

const { service } = useCool();
const api = (service as any).cms.distribution;

const statusMap: Record<number, string> = {
	0: '草稿',
	1: '待审核',
	2: '已发布',
	3: '已下线',
	4: '已驳回',
	5: '定时待发布',
	6: '定时待下线'
};

const articleStatusMap: Record<number, string> = {
	0: '草稿',
	1: '待审核',
	2: '已发布',
	3: '已下线',
	4: '已驳回',
	5: '定时待发布',
	6: '定时待下线'
};

const loading = ref(false);
const list = ref<any[]>([]);
const total = ref(0);
const sites = ref<any[]>([]);

const query = reactive<{
	siteId?: number;
	status?: number;
	keyword: string;
	page: number;
	size: number;
}>({
	siteId: undefined,
	status: undefined,
	keyword: '',
	page: 1,
	size: 20
});

function statusTag(status: number) {
	if (status === 2) return 'success';
	if (status === 3) return 'info';
	if (status === 4) return 'danger';
	if (status === 5 || status === 6) return 'warning';
	return '';
}

async function load() {
	loading.value = true;
	try {
		const res = await api.page({
			page: query.page,
			size: query.size,
			siteId: query.siteId,
			status: query.status,
			keyword: query.keyword || undefined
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

function reset() {
	query.siteId = undefined;
	query.status = undefined;
	query.keyword = '';
	reload();
}

onMounted(async () => {
	// 站点下拉用于筛选，失败不阻塞列表
	try {
		sites.value = (await (service as any).cms.site.list({})) || [];
	} catch {
		sites.value = [];
	}
	await load();
});
</script>

<style lang="scss" scoped>
.toolbar {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 14px;
	flex-wrap: wrap;
}

.hint {
	color: var(--el-text-color-secondary);
	font-size: 13px;
}

.slug {
	margin-left: 8px;
	color: var(--el-text-color-secondary);
	font-size: 12px;
}

.pager {
	display: flex;
	justify-content: flex-end;
	margin-top: 14px;
}
</style>