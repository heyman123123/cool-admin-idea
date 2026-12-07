<template>
	<div class="p-3">
		<cms-site-switch @change="onSiteChange" />

		<el-card shadow="never">
			<div class="toolbar">
				<el-select v-model="query.channelId" placeholder="全部栏目" clearable style="width: 180px" @change="load">
					<el-option v-for="c in channelOptions" :key="c.id" :label="c.name || c.code" :value="c.id" />
				</el-select>
				<el-select v-model="query.status" placeholder="全部状态" clearable style="width: 150px" @change="load">
					<el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
				</el-select>
				<el-input v-model="query.keyWord" placeholder="搜索标题" clearable style="width: 200px" @keyup.enter="load" />
				<el-button type="primary" @click="load">查询</el-button>
				<el-button @click="openAdd">新增文章</el-button>
			</div>

			<el-table v-loading="loading" :data="list" border>
				<el-table-column prop="title" label="标题" min-width="240" show-overflow-tooltip />
				<el-table-column prop="channelName" label="栏目" min-width="120" />
				<el-table-column label="状态" width="120">
					<template #default="{ row }">
						<el-tag :type="statusTag(row.status)" effect="plain">
							{{ statusLabel(row.status) }}
						</el-tag>
					</template>
				</el-table-column>
				<el-table-column label="推荐" width="90">
					<template #default="{ row }">
						<el-tag v-if="row.isRecommend" type="warning" effect="plain">推荐</el-tag>
						<span v-else>-</span>
					</template>
				</el-table-column>
				<el-table-column prop="publishedAt" label="发布时间" min-width="170" />
				<el-table-column prop="createTime" label="创建时间" min-width="170" />
				<el-table-column label="操作" width="300" fixed="right">
					<template #default="{ row }">
						<el-button link type="primary" @click="openEdit(row)">编辑</el-button>
						<el-dropdown trigger="click" @command="(cmd: string) => doAction(row, cmd)">
							<el-button link type="primary">
								流转<el-icon><arrow-down /></el-icon>
							</el-button>
							<template #dropdown>
								<el-dropdown-menu>
									<el-dropdown-item v-for="a in actionsFor(row.status)" :key="a.action" :command="a.action">
										{{ a.label }}
									</el-dropdown-item>
								</el-dropdown-menu>
							</template>
						</el-dropdown>
						<el-button link type="primary" @click="openVersions(row)">版本</el-button>
						<el-button link type="primary" @click="openDistribute(row)">分发</el-button>
					</template>
				</el-table-column>
			</el-table>

			<div class="pager">
				<el-pagination
					v-model:current-page="query.page"
					v-model:page-size="query.size"
					:total="total"
					:layout="'total, sizes, prev, pager, next'"
					@current-change="load"
					@size-change="load"
				/>
			</div>
		</el-card>

		<!-- 编辑抽屉 -->
		<el-drawer v-model="editVisible" :title="form.id ? '编辑文章' : '新增文章'" size="820px">
			<el-form :model="form" label-width="90px">
				<el-row :gutter="12">
					<el-col :span="12">
						<el-form-item label="所属栏目">
							<el-select v-model="form.channelId" style="width: 100%">
								<el-option v-for="c in channelOptions" :key="c.id" :label="c.name || c.code" :value="c.id" />
							</el-select>
						</el-form-item>
					</el-col>
					<el-col :span="12">
						<el-form-item label="文章类型">
							<el-select v-model="form.type" style="width: 100%">
								<el-option label="普通文章" value="article" />
								<el-option label="单页" value="page" />
								<el-option label="外链" value="link" />
							</el-select>
						</el-form-item>
					</el-col>
				</el-row>
				<el-row :gutter="12">
					<el-col :span="12">
						<el-form-item label="作者">
							<el-input v-model="form.author" />
						</el-form-item>
					</el-col>
					<el-col :span="12">
						<el-form-item label="封面">
							<el-input v-model="form.cover" placeholder="图片地址" />
						</el-form-item>
					</el-col>
				</el-row>
				<el-row :gutter="12">
					<el-col :span="8">
						<el-form-item label="置顶">
							<el-switch v-model="form.isTop" :active-value="1" :inactive-value="0" />
						</el-form-item>
					</el-col>
					<el-col :span="8">
						<el-form-item label="推荐">
							<el-switch v-model="form.isRecommend" :active-value="1" :inactive-value="0" />
						</el-form-item>
					</el-col>
					<el-col :span="8">
						<el-form-item label="排序">
							<el-input-number v-model="form.orderNum" :min="1" />
						</el-form-item>
					</el-col>
				</el-row>
			</el-form>

			<el-tabs v-model="activeLang" class="lang-tabs">
				<el-tab-pane v-for="l in langOptions" :key="l.value" :label="l.label" :name="l.value">
					<el-form label-width="90px">
						<el-form-item label="标题">
							<el-input v-model="langs[l.value].title" />
						</el-form-item>
						<el-form-item label="摘要">
							<el-input v-model="langs[l.value].summary" type="textarea" :rows="2" />
						</el-form-item>
						<el-form-item label="Slug">
							<el-input v-model="langs[l.value].slug" />
						</el-form-item>
						<el-form-item label="内容">
							<el-input v-model="langs[l.value].content" type="textarea" :rows="10" />
						</el-form-item>
						<el-form-item label="SEO">
							<el-input v-model="langs[l.value].seo" type="textarea" :rows="2" placeholder="JSON，如 {&quot;title&quot;:&quot;xx&quot;}" />
						</el-form-item>
					</el-form>
				</el-tab-pane>
			</el-tabs>

			<template #footer>
				<el-button @click="editVisible = false">取消</el-button>
				<el-button type="primary" :loading="saving" @click="save">保存</el-button>
			</template>
		</el-drawer>

		<!-- 版本抽屉 -->
		<el-drawer v-model="versionVisible" title="版本历史" size="520px">
			<el-timeline v-if="versions.length">
				<el-timeline-item
					v-for="v in versions"
					:key="v.id"
					:timestamp="v.createTime"
					placement="top"
				>
					<div class="version-item">
						<span>版本 {{ v.version }} · {{ v.action }}</span>
						<el-button link type="primary" @click="rollback(v)">回滚到此版本</el-button>
					</div>
				</el-timeline-item>
			</el-timeline>
			<el-empty v-else description="暂无版本记录" />
		</el-drawer>

		<!-- 分发弹窗 -->
		<el-dialog v-model="distributeVisible" title="分发到站点" width="480px">
			<el-checkbox-group v-model="distributeSiteIds">
				<el-checkbox v-for="s in sites" :key="s.id" :label="s.id">{{ s.name }}</el-checkbox>
			</el-checkbox-group>
			<template #footer>
				<el-button @click="distributeVisible = false">取消</el-button>
				<el-button type="primary" @click="confirmDistribute">分发</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-article' });

import { ref, reactive, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowDown } from '@element-plus/icons-vue';
import { useCool } from '/@/cool';
import CmsSiteSwitch from '../components/site-switch.vue';
import { useCmsSite } from '../hooks/use-cms-site';

const { service } = useCool();
const api = (service as any).cms.article;
const { sites, currentId } = useCmsSite();

const list = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const channelOptions = ref<any[]>([]);

const query = reactive<any>({ page: 1, size: 10, channelId: '', status: '', keyWord: '' });

const langOptions = [
	{ label: '简体中文', value: 'zh-cn' },
	{ label: 'English', value: 'en' },
	{ label: '日本語', value: 'ja' }
];

const statusOptions = [
	{ label: '草稿', value: 0 },
	{ label: '待审核', value: 1 },
	{ label: '已发布', value: 2 },
	{ label: '已下线', value: 3 },
	{ label: '已驳回', value: 4 },
	{ label: '定时待发布', value: 5 },
	{ label: '定时待下线', value: 6 }
];

const actionMap: Record<string, { action: string; label: string }[]> = {
	0: [
		{ action: 'submit', label: '提交审核' },
		{ action: 'publish', label: '直接发布' },
		{ action: 'schedulePublish', label: '定时发布' }
	],
	1: [
		{ action: 'approve', label: '审核通过' },
		{ action: 'reject', label: '驳回' },
		{ action: 'backToDraft', label: '退回草稿' }
	],
	2: [
		{ action: 'offline', label: '下线' },
		{ action: 'scheduleOffline', label: '定时下线' }
	],
	3: [{ action: 'republish', label: '重新发布' }],
	4: [
		{ action: 'submit', label: '重新提交' },
		{ action: 'backToDraft', label: '退回草稿' }
	],
	5: [{ action: 'cancelSchedule', label: '取消定时' }],
	6: [{ action: 'cancelSchedule', label: '取消定时' }]
};

function actionsFor(status: number) {
	return actionMap[status] || [];
}

function statusLabel(v: number) {
	return statusOptions.find(s => s.value === v)?.label || '未知';
}

function statusTag(v: number) {
	const map: Record<number, any> = {
		0: 'info',
		1: 'warning',
		2: 'success',
		3: 'info',
		4: 'danger',
		5: 'primary',
		6: 'warning'
	};
	return map[v] || 'info';
}

async function loadChannels() {
	if (!currentId.value) return;
	const treeData = await (service as any).cms.channel.tree({
		siteId: currentId.value,
		lang: 'zh-cn'
	});
	const flat: any[] = [];
	const walk = (nodes: any[]) => {
		for (const n of nodes) {
			flat.push({ id: n.id, name: n.name, code: n.code });
			if (n.children?.length) walk(n.children);
		}
	};
	walk(treeData || []);
	channelOptions.value = flat;
}

async function load() {
	if (!currentId.value) return;
	loading.value = true;
	try {
		const res = await api.page({
			...query,
			siteId: currentId.value,
			channelId: query.channelId || undefined,
			status: query.status === '' ? undefined : query.status
		});
		list.value = res?.list || [];
		total.value = res?.pagination?.total || 0;
	} finally {
		loading.value = false;
	}
}

function onSiteChange() {
	loadChannels();
	load();
}

// 编辑
const editVisible = ref(false);
const activeLang = ref('zh-cn');
const form = ref<any>({});
const langs = reactive<any>({});

function resetLangs(data?: any) {
	for (const l of langOptions) {
		const row = data?.[l.value] || {};
		langs[l.value] = {
			title: row.title || '',
			summary: row.summary || '',
			slug: row.slug || '',
			content: row.content || '',
			seo: row.seo ? JSON.stringify(row.seo) : ''
		};
	}
}

function openAdd() {
	form.value = {
		siteId: currentId.value,
		channelId: channelOptions.value[0]?.id,
		type: 'article',
		author: '',
		cover: '',
		isTop: 0,
		isRecommend: 0,
		orderNum: 1
	};
	resetLangs();
	activeLang.value = 'zh-cn';
	editVisible.value = true;
}

async function openEdit(row: any) {
	const detail = await api.detail({ id: row.id });
	form.value = { ...(detail.article || detail) };
	const map: any = {};
	for (const r of detail.langs || []) {
		map[r.lang] = r;
	}
	resetLangs(map);
	activeLang.value = 'zh-cn';
	editVisible.value = true;
}

async function save() {
	saving.value = true;
	try {
		const payloadLangs: any = {};
		for (const l of langOptions) {
			const item = langs[l.value];
			if (!item.title && !item.content) continue;
			let seo = null;
			try {
				seo = item.seo ? JSON.parse(item.seo) : null;
			} catch (e) {
				seo = null;
			}
			payloadLangs[l.value] = {
				title: item.title,
				summary: item.summary,
				slug: item.slug,
				content: item.content,
				seo
			};
		}
		await api.save({ article: form.value, langs: payloadLangs });
		ElMessage.success('已保存');
		editVisible.value = false;
		load();
	} finally {
		saving.value = false;
	}
}

// 流转
async function doAction(row: any, action: string) {
	const payload: any = {};
	if (action === 'schedulePublish' || action === 'scheduleOffline') {
		const { value } = await ElMessageBox.prompt('请输入执行时间（YYYY-MM-DD HH:mm:ss）', '定时设置', {
			inputPlaceholder: '2026-01-01 08:00:00'
		});
		payload.scheduledAt = value;
	}
	if (action === 'reject') {
		const { value } = await ElMessageBox.prompt('请输入驳回原因', '驳回', {
			inputPlaceholder: '请说明驳回原因'
		});
		payload.reason = value;
	}
	await api.transition({ id: row.id, action, payload });
	ElMessage.success('操作成功');
	load();
}

// 版本
const versionVisible = ref(false);
const versions = ref<any[]>([]);
const versionArticleId = ref<number | null>(null);

async function openVersions(row: any) {
	versionArticleId.value = row.id;
	const res = await api.versions({ id: row.id });
	versions.value = res || [];
	versionVisible.value = true;
}

async function rollback(v: any) {
	await ElMessageBox.confirm(`确认回滚到版本 ${v.version}？`, '提示', { type: 'warning' });
	await api.rollback({ id: versionArticleId.value, versionId: v.id });
	ElMessage.success('已回滚');
	versionVisible.value = false;
	load();
}

// 分发
const distributeVisible = ref(false);
const distributeSiteIds = ref<number[]>([]);
const distributeArticleId = ref<number | null>(null);

function openDistribute(row: any) {
	distributeArticleId.value = row.id;
	distributeSiteIds.value = [];
	distributeVisible.value = true;
}

async function confirmDistribute() {
	await api.distribute({ id: distributeArticleId.value, siteIds: distributeSiteIds.value });
	ElMessage.success('已分发');
	distributeVisible.value = false;
}

onMounted(async () => {
	await useCmsSite().load();
	onSiteChange();
});
</script>

<style lang="scss" scoped>
.toolbar {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
	flex-wrap: wrap;
}
.pager {
	display: flex;
	justify-content: flex-end;
	margin-top: 12px;
}
.lang-tabs {
	margin-top: 8px;
}
.version-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
}
</style>
