<template>
	<div class="cms-article">
		<!-- ================= 编辑页（整页模式，复用后台外壳） ================= -->
		<div v-if="editVisible" class="ae-shell">
			<!-- 顶栏 -->
			<header class="ae-topbar">
				<div class="ae-topbar-left">
					<button class="ae-back" type="button" :aria-label="$t('返回列表')" @click="editVisible = false">
						<el-icon><arrow-left /></el-icon>
					</button>
					<nav class="ae-crumb">
						<span>{{ $t('内容管理') }}</span>
						<i>/</i>
						<span>{{ $t('文章') }}</span>
						<i>/</i>
						<b>{{ form.id ? $t('编辑文章') : $t('新建文章') }}</b>
					</nav>
				</div>
				<div class="ae-topbar-actions">
					<el-button @click="editVisible = false">{{ $t('取消') }}</el-button>
					<el-button type="primary" class="ae-primary" :loading="saving" @click="save">
						{{ $t('保存') }}
					</el-button>
				</div>
			</header>

			<div class="ae-body">
				<!-- 主编辑区 -->
				<section class="ae-main">
					<div class="ae-card">
						<el-alert
							v-if="isEmpty"
							type="warning"
							:closable="false"
							style="margin-bottom: 12px"
							:title="$t('语言字典未配置，请到系统管理 → 字典管理维护 cms_lang')"
						/>
						<el-tabs v-model="activeLang" class="ae-lang-tabs">
							<el-tab-pane v-for="l in displayLangs" :key="l.value" :label="l.label" :name="l.value" lazy>
								<!-- 标题 -->
								<div class="ae-field">
									<div class="ae-label">
										<span>{{ $t('标题') }} <em class="ae-req">*</em></span>
										<span class="ae-count">{{ (langs[l.value].title || '').length }} / 60</span>
									</div>
									<el-input
										v-model="langs[l.value].title"
										class="ae-title-input"
										maxlength="60"
										:placeholder="$t('给文章起个标题…')"
									/>
								</div>

								<!-- 摘要 -->
								<div class="ae-field">
									<div class="ae-label">
										<span>{{ $t('摘要') }}</span>
										<span class="ae-count">{{ (langs[l.value].summary || '').length }} / 160</span>
									</div>
									<el-input
										v-model="langs[l.value].summary"
										type="textarea"
										:rows="2"
										maxlength="160"
										:placeholder="$t('用一两句话概括文章，会显示在列表和分享卡片上。')"
									/>
								</div>

								<!-- Slug -->
								<div class="ae-field">
									<div class="ae-label">
										<span>{{ $t('URL 别名 (Slug)') }}</span>
										<span class="ae-hint">{{ $t('留空自动生成') }}</span>
									</div>
									<el-input v-model="langs[l.value].slug" placeholder="how-to-redesign-admin" />
								</div>

								<div class="ae-divider"></div>

								<!-- 正文 -->
								<div class="ae-field">
									<div class="ae-label">
										<span>{{ $t('正文') }}</span>
										<span class="ae-hint">{{ $t('支持富文本 / HTML') }}</span>
									</div>
									<cl-editor-tinymce
										v-model="langs[l.value].content"
										:height="460"
										class="ae-content-editor"
									/>
								</div>

								<!-- SEO -->
								<div class="ae-field">
									<cms-seo-editor v-model="langs[l.value].seo" />
								</div>
							</el-tab-pane>
						</el-tabs>
					</div>
				</section>

				<!-- 右侧设置栏 -->
				<aside class="ae-aside">
					<!-- 发布设置 -->
					<div class="ae-panel">
						<div class="ae-panel-head">
							<h3>{{ $t('发布设置') }}</h3>
							<span class="ae-pill" :class="statusClass(form.status)">{{ statusLabel(form.status) }}</span>
						</div>
						<div class="ae-field">
							<div class="ae-label"><span>{{ $t('所属栏目') }} <em class="ae-req">*</em></span></div>
							<el-select v-model="form.channelId" style="width: 100%" :placeholder="$t('请选择栏目')">
								<el-option v-for="c in channelOptions" :key="c.id" :label="c.name || c.code" :value="c.id" />
							</el-select>
						</div>
						<div class="ae-field">
							<div class="ae-label"><span>{{ $t('文章类型') }}</span></div>
							<el-select v-model="form.type" style="width: 100%">
								<el-option :label="$t('普通文章')" value="article" />
								<el-option :label="$t('单页')" value="page" />
								<el-option :label="$t('外链')" value="link" />
							</el-select>
						</div>
						<div class="ae-field">
							<div class="ae-label"><span>{{ $t('作者') }}</span></div>
							<el-input v-model="form.author" :placeholder="$t('请输入作者')" />
						</div>
						<div class="ae-meta">
							<span class="ae-meta-label">{{ $t('发布时间') }}</span>
							<span class="ae-meta-val">{{ form.publishedAt ? formatDate(form.publishedAt) : $t('尚未发布') }}</span>
						</div>
					</div>

					<!-- 展示设置 -->
					<div class="ae-panel">
						<div class="ae-panel-head">
							<h3>{{ $t('展示设置') }}</h3>
						</div>
						<div class="ae-switch-row">
							<span>{{ $t('置顶') }}</span>
							<el-switch v-model="form.isTop" :active-value="1" :inactive-value="0" />
						</div>
						<div class="ae-switch-row">
							<span>{{ $t('推荐') }}</span>
							<el-switch v-model="form.isRecommend" :active-value="1" :inactive-value="0" />
						</div>
						<div class="ae-field">
							<div class="ae-label"><span>{{ $t('排序') }}</span></div>
							<el-input-number v-model="form.orderNum" :min="1" style="width: 100%" />
						</div>
					</div>

					<!-- 封面 -->
					<div class="ae-panel">
						<div class="ae-panel-head">
							<h3>{{ $t('封面') }}</h3>
						</div>
						<div class="ae-field">
							<el-input v-model="form.cover" :placeholder="$t('图片地址')" />
						</div>
						<img v-if="form.cover" :src="form.cover" class="ae-cover-img" :alt="$t('封面预览')" />
					</div>
				</aside>
			</div>
		</div>

		<!-- ================= 列表页 ================= -->
		<div v-else class="p-3">
			<cms-site-switch @change="onSiteChange" />

			<el-card shadow="never">
				<div class="toolbar">
					<el-select v-model="query.channelId" :placeholder="$t('全部栏目')" clearable style="width: 180px" @change="load">
						<el-option v-for="c in channelOptions" :key="c.id" :label="c.name || c.code" :value="c.id" />
					</el-select>
					<el-select v-model="query.status" :placeholder="$t('全部状态')" clearable style="width: 150px" @change="load">
						<el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
					</el-select>
					<el-input v-model="query.keyWord" :placeholder="$t('搜索标题')" clearable style="width: 200px" @keyup.enter="load" />
					<el-button type="primary" @click="load">{{ $t('查询') }}</el-button>
					<el-button @click="openAdd">{{ $t('新增文章') }}</el-button>
				</div>

				<el-table v-loading="loading" :data="list" border>
					<el-table-column prop="title" :label="$t('标题')" min-width="240" show-overflow-tooltip />
					<el-table-column prop="channelName" :label="$t('栏目')" min-width="120" />
					<el-table-column :label="$t('状态')" width="120">
						<template #default="{ row }">
							<el-tag :type="statusTag(row.status)" effect="plain">
								{{ statusLabel(row.status) }}
							</el-tag>
						</template>
					</el-table-column>
					<el-table-column :label="$t('推荐')" width="90">
						<template #default="{ row }">
							<el-tag v-if="row.isRecommend" type="warning" effect="plain">{{ $t('推荐') }}</el-tag>
							<span v-else>-</span>
						</template>
					</el-table-column>
					<el-table-column prop="publishedAt" :label="$t('发布时间')" min-width="170" />
					<el-table-column prop="createTime" :label="$t('创建时间')" min-width="170" />
					<el-table-column :label="$t('操作')" width="280" fixed="right" align="left">
						<template #default="{ row }">
							<div class="ops">
								<el-button link type="primary" @click="openEdit(row)">{{ $t('编辑') }}</el-button>
								<el-dropdown trigger="click" @command="(cmd: string) => doAction(row, cmd)">
									<el-button link type="primary">
										{{ $t('流转') }}
										<el-icon class="el-icon--right"><arrow-down /></el-icon>
									</el-button>
									<template #dropdown>
										<el-dropdown-menu>
											<el-dropdown-item
												v-for="a in actionsFor(row.status)"
												:key="a.action"
												:command="a.action"
											>
												{{ a.label }}
											</el-dropdown-item>
										</el-dropdown-menu>
									</template>
								</el-dropdown>
								<el-button link type="primary" @click="openVersions(row)">{{ $t('版本') }}</el-button>
								<el-button link type="primary" @click="openDistribute(row)">{{ $t('分发') }}</el-button>
							</div>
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
		</div>

		<!-- 版本抽屉 -->
		<el-drawer v-model="versionVisible" :title="$t('版本历史')" size="520px">
			<el-timeline v-if="versions.length">
				<el-timeline-item
					v-for="v in versions"
					:key="v.id"
					:timestamp="v.createTime"
					placement="top"
				>
					<div class="version-item">
						<span>{{ $t('版本') }} {{ v.version }} · {{ versionLabel(v.action) }}</span>
						<el-button link type="primary" @click="rollback(v)">{{ $t('回滚到此版本') }}</el-button>
					</div>
				</el-timeline-item>
			</el-timeline>
			<el-empty v-else :description="$t('暂无版本记录')" />
		</el-drawer>

		<!-- 分发弹窗 -->
		<el-dialog v-model="distributeVisible" :title="$t('分发到站点')" width="480px">
			<el-checkbox-group v-model="distributeSiteIds">
				<el-checkbox v-for="s in sites" :key="s.id" :label="s.id">{{ s.name }}</el-checkbox>
			</el-checkbox-group>
			<template #footer>
				<el-button @click="distributeVisible = false">{{ $t('取消') }}</el-button>
				<el-button type="primary" @click="confirmDistribute">{{ $t('分发') }}</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-article' });

import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowDown, ArrowLeft } from '@element-plus/icons-vue';
import { useCool } from '/@/cool';
import { t } from '/@/plugins/i18n';
import CmsSiteSwitch from '../components/site-switch.vue';
import CmsSeoEditor from '../components/seo-editor.vue';
import { useCmsSite } from '../hooks/use-cms-site';
import { useCmsLang } from '../hooks/use-cms-lang';

const { service } = useCool();
const api = (service as any).cms.article;
const { sites, currentId } = useCmsSite();
const { langOptions, isEmpty, fallbackOf } = useCmsLang();

// 当前站点已启用语言（用于字典为空时按站点 langs 兜底，AC-4）
const siteLangs = computed<string[]>(() => {
	const site = sites.value.find((s: any) => s.id === currentId.value);
	return ((site?.langs as string[]) || []).filter(Boolean);
});

// 语言 tab：字典优先；字典为空时按站点 langs 兜底，站点也为空才回退内置 zh-cn（AC-4）
const displayLangs = computed<{ label: string; value: string }[]>(() =>
	langOptions.value.length
		? langOptions.value
		: fallbackOf(siteLangs.value).map(code => ({ label: code, value: code }))
);

const list = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const channelOptions = ref<any[]>([]);

const query = reactive<any>({ page: 1, size: 10, channelId: '', status: '', keyWord: '' });

const STATUS_KEYS: Record<number, string> = {
	0: '草稿',
	1: '待审核',
	2: '已发布',
	3: '已下线',
	4: '已驳回',
	5: '定时待发布',
	6: '定时待下线'
};

const statusOptions = computed(() =>
	Object.keys(STATUS_KEYS).map(k => ({
		label: t(STATUS_KEYS[Number(k)]),
		value: Number(k)
	}))
);

const ACTION_KEYS: Record<number, { action: string; key: string }[]> = {
	0: [
		{ action: 'submit', key: '提交审核' },
		{ action: 'publish', key: '直接发布' },
		{ action: 'schedulePublish', key: '定时发布' }
	],
	1: [
		{ action: 'approve', key: '审核通过' },
		{ action: 'reject', key: '驳回' },
		{ action: 'backToDraft', key: '退回草稿' }
	],
	2: [
		{ action: 'offline', key: '下线' },
		{ action: 'scheduleOffline', key: '定时下线' }
	],
	3: [{ action: 'republish', key: '重新发布' }],
	4: [
		{ action: 'submit', key: '重新提交' },
		{ action: 'backToDraft', key: '退回草稿' }
	],
	5: [{ action: 'cancelSchedule', key: '取消定时' }],
	6: [{ action: 'cancelSchedule', key: '取消定时' }]
};

function actionsFor(status: number) {
	return (ACTION_KEYS[status] || []).map(i => ({
		action: i.action,
		label: t(i.key)
	}));
}

const VERSION_ACTION_KEYS: Record<string, string> = {
	save: '保存',
	submit: '提交审核',
	approve: '审核通过',
	reject: '审核驳回',
	offline: '下线',
	rollback: '回滚版本',
	publish: '直接发布',
	republish: '重新发布'
};

/** 版本快照里的 action 是英文枚举，翻译成当前语言文案 */
function versionLabel(action: string) {
	return t(VERSION_ACTION_KEYS[action] || action);
}

function statusLabel(v: number) {
	return statusOptions.value.find(s => s.value === v)?.label || t('草稿');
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

function statusClass(v: number) {
	const map: Record<number, string> = {
		0: 'is-draft',
		1: 'is-pending',
		2: 'is-pub',
		3: 'is-offline',
		4: 'is-reject',
		5: 'is-sched',
		6: 'is-sched'
	};
	return map[v] || 'is-draft';
}

function formatDate(d: any) {
	if (!d) return '';
	const date = new Date(d);
	if (isNaN(date.getTime())) return String(d);
	const p = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`;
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
	// 语言选项：字典优先，空字典按站点 langs 兜底（displayLangs 已封装）
	const opts = displayLangs.value;
	const keep: Record<string, boolean> = {};
	for (const l of opts) {
		keep[l.value] = true;
		const row = data?.[l.value] || {};
		langs[l.value] = {
			title: row.title || '',
			summary: row.summary || '',
			slug: row.slug || '',
			content: row.content || '',
			seo: row.seo || null
		};
	}
	// 清掉不在当前语言列表里的旧键，避免 tab 与数据错位
	for (const key of Object.keys(langs)) {
		if (!keep[key]) {
			delete langs[key];
		}
	}
}

// 正文空判定：剥掉 html 标签与空白实体后长度为 0 视为空（避免 <p><br></p> 被当作有内容）
function isEmptyHtml(html: any): boolean {
	if (!html) return true;
	return String(html)
		.replace(/<[^>]*>/g, '')
		.replace(/&nbsp;|&#160;|\s/g, '').length === 0;
}

function openAdd() {
	form.value = {
		siteId: currentId.value,
		channelId: channelOptions.value[0]?.id,
		type: 'article',
		author: '',
		cover: '',
		status: 0,
		isTop: 0,
		isRecommend: 0,
		orderNum: 1
	};
	resetLangs();
	activeLang.value = displayLangs.value[0]?.value || 'zh-cn';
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
	activeLang.value = displayLangs.value[0]?.value || 'zh-cn';
	editVisible.value = true;
}

async function save() {
	saving.value = true;
	try {
		const payloadLangs: any = {};
		for (const l of displayLangs.value) {
			const item = langs[l.value];
			if (!item) continue;
			if (!item.title && isEmptyHtml(item.content)) continue;
			payloadLangs[l.value] = {
				title: item.title,
				summary: item.summary,
				slug: item.slug,
				content: item.content,
				seo: item.seo || null
			};
		}
		await api.save({ article: form.value, langs: payloadLangs });
		ElMessage.success(t('已保存'));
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
		const { value } = await ElMessageBox.prompt(
			t('请输入执行时间（YYYY-MM-DD HH:mm:ss）'),
			t('定时设置'),
			{ inputPlaceholder: '2026-01-01 08:00:00' }
		);
		payload.scheduledAt = value;
	}
	if (action === 'reject') {
		const { value } = await ElMessageBox.prompt(
			t('请输入驳回原因'),
			t('驳回'),
			{ inputPlaceholder: t('请说明驳回原因') }
		);
		payload.reason = value;
	}
	await api.transition({ id: row.id, action, payload });
	ElMessage.success(t('操作成功'));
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
	await ElMessageBox.confirm(
		t('确认回滚到版本 {v}？', { v: String(v.version) }),
		t('提示'),
		{ type: 'warning' }
	);
	await api.rollback({ id: versionArticleId.value, versionId: v.id });
	ElMessage.success(t('已回滚'));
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
	ElMessage.success(t('已分发'));
	distributeVisible.value = false;
}

onMounted(async () => {
	await useCmsSite().load();
	onSiteChange();
});
</script>

<style lang="scss" scoped>
/* ===== 极简白 · 设计变量 ===== */
.cms-article {
	height: 100%;
	overflow: auto;

	--ae-bg: #fafaf9;
	--ae-card: #ffffff;
	--ae-text: #18181b;
	--ae-muted: #6b6b73;
	--ae-weak: #a1a1aa;
	--ae-line: #e4e4e7;
	--ae-line-strong: #d4d4d8;
	--ae-accent: #2563eb;
	--ae-accent-soft: rgba(37, 99, 235, 0.08);
	--ae-radius: 14px;
	--ae-shadow: 0 1px 2px rgba(24, 24, 27, 0.06);
}

.toolbar {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
	flex-wrap: wrap;
}
.ops {
	display: inline-flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 4px;
	line-height: 1;

	:deep(.el-button) {
		margin-left: 0;
	}
	:deep(.el-dropdown) {
		display: inline-flex;
		align-items: center;
		vertical-align: middle;
	}
}
.pager {
	display: flex;
	justify-content: flex-end;
	margin-top: 12px;
}
.version-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

/* ===== 整页编辑视图 ===== */
.ae-shell {
	display: flex;
	flex-direction: column;
	min-height: 100%;
	background: var(--ae-bg);
	border-radius: 14px;
	overflow: hidden;
}

.ae-topbar {
	position: sticky;
	top: 0;
	z-index: 10;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 12px 22px;
	background: var(--ae-card);
	border-bottom: 1px solid var(--ae-line);
}

.ae-topbar-left {
	display: flex;
	align-items: center;
	gap: 14px;
	min-width: 0;
}

.ae-back {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 34px;
	height: 34px;
	border: 1px solid var(--ae-line);
	background: #fff;
	border-radius: 9px;
	color: var(--ae-text);
	cursor: pointer;
	font-size: 15px;
	transition: background 0.15s;
}
.ae-back:hover {
	background: #f4f4f5;
}

.ae-crumb {
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: 13.5px;
	color: var(--ae-muted);
	white-space: nowrap;
	overflow: hidden;
	i {
		font-style: normal;
		color: var(--ae-line-strong);
	}
	b {
		color: var(--ae-text);
		font-weight: 600;
	}
}

.ae-topbar-actions {
	display: flex;
	gap: 10px;
	flex-shrink: 0;
}

.ae-body {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 320px;
	gap: 22px;
	padding: 22px;
	align-items: start;
}

.ae-card {
	background: var(--ae-card);
	border: 1px solid var(--ae-line);
	border-radius: var(--ae-radius);
	box-shadow: var(--ae-shadow);
	padding: 6px 24px 26px;
}

.ae-aside {
	display: flex;
	flex-direction: column;
	gap: 18px;
	position: sticky;
	top: 78px;
}

.ae-panel {
	background: var(--ae-card);
	border: 1px solid var(--ae-line);
	border-radius: var(--ae-radius);
	box-shadow: var(--ae-shadow);
	padding: 16px 18px 18px;
}

.ae-panel-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding-bottom: 12px;
	margin-bottom: 4px;
	border-bottom: 1px solid var(--ae-line);
	h3 {
		margin: 0;
		font-size: 14px;
		font-weight: 600;
		color: var(--ae-text);
		letter-spacing: -0.01em;
	}
}

.ae-field {
	margin-top: 15px;
}

.ae-label {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	margin-bottom: 7px;
	font-size: 12.5px;
	color: var(--ae-muted);
}
.ae-req {
	color: #dc2626;
	font-style: normal;
}
.ae-count {
	color: var(--ae-weak);
	font-variant-numeric: tabular-nums;
}
.ae-hint {
	color: var(--ae-weak);
	font-size: 12px;
}

.ae-divider {
	height: 1px;
	background: var(--ae-line);
	margin: 22px 0;
}

.ae-switch-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 10px 0;
	font-size: 13px;
	color: var(--ae-text);
	&:not(:last-child) {
		border-bottom: 1px solid var(--ae-line);
	}
}

.ae-meta {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 16px;
	padding-top: 13px;
	border-top: 1px solid var(--ae-line);
	font-size: 12.5px;
}
.ae-meta-label {
	color: var(--ae-muted);
}
.ae-meta-val {
	color: var(--ae-text);
	font-variant-numeric: tabular-nums;
}

.ae-cover-img {
	display: block;
	width: 100%;
	margin-top: 12px;
	border-radius: 10px;
	border: 1px solid var(--ae-line);
	object-fit: cover;
	max-height: 160px;
}

/* 状态 pill */
.ae-pill {
	font-size: 12px;
	padding: 2px 10px;
	border-radius: 999px;
	font-weight: 500;
	line-height: 1.6;
}
.ae-pill.is-draft,
.ae-pill.is-offline {
	background: #f4f4f5;
	color: #6b6b73;
}
.ae-pill.is-pending {
	background: #fef3c7;
	color: #92400e;
}
.ae-pill.is-pub {
	background: #dcfce7;
	color: #166534;
}
.ae-pill.is-reject {
	background: #fee2e2;
	color: #b91c1c;
}
.ae-pill.is-sched {
	background: var(--ae-accent-soft);
	color: var(--ae-accent);
}

/* ===== Element Plus 覆写（仅作用于本页） ===== */
:deep(.ae-primary) {
	--el-button-bg-color: #18181b;
	--el-button-border-color: #18181b;
	--el-button-hover-bg-color: #27272a;
	--el-button-hover-border-color: #27272a;
	--el-button-active-bg-color: #000;
	--el-button-active-border-color: #000;
}

:deep(.el-input__wrapper),
:deep(.el-textarea__inner),
:deep(.el-select__wrapper),
:deep(.el-input-number .el-input__wrapper) {
	border-radius: 10px;
	box-shadow: 0 0 0 1px var(--ae-line) inset;
	background: #fff;
}

:deep(.el-input__wrapper.is-focus),
:deep(.el-textarea__inner:focus),
:deep(.el-select__wrapper.is-focused),
:deep(.el-input-number .el-input__wrapper.is-focus) {
	box-shadow:
		0 0 0 1px var(--ae-accent) inset,
		0 0 0 3px var(--ae-accent-soft);
}

:deep(.ae-title-input .el-input__wrapper) {
	padding: 8px 14px;
}
:deep(.ae-title-input .el-input__inner) {
	font-size: 22px;
	font-weight: 600;
	letter-spacing: -0.02em;
	color: var(--ae-text);
	height: 44px;
}
:deep(.ae-title-input .el-input__inner::placeholder) {
	color: var(--ae-weak);
	font-weight: 500;
}

:deep(.ae-content-editor) {
	border-radius: 10px;
	overflow: hidden;
}
:deep(.ae-content-editor .tox-tinymce) {
	border-radius: 10px;
	border-color: var(--ae-line);
}

/* Tab 样式 */
:deep(.ae-lang-tabs .el-tabs__nav-wrap::after) {
	height: 1px;
	background: var(--ae-line);
}
:deep(.ae-lang-tabs .el-tabs__item) {
	height: 46px;
	font-size: 14px;
	color: var(--ae-muted);
}
:deep(.ae-lang-tabs .el-tabs__item.is-active) {
	color: var(--ae-text);
	font-weight: 600;
}
:deep(.ae-lang-tabs .el-tabs__active-bar) {
	height: 2px;
	background: var(--ae-text);
}

@media (max-width: 1120px) {
	.ae-body {
		grid-template-columns: 1fr;
	}
	.ae-aside {
		position: static;
	}
}
</style>
