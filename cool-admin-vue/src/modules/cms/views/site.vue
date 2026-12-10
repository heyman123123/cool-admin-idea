<template>
	<cl-crud ref="Crud">
		<el-alert
			v-if="isEmpty"
			class="mb-3"
			type="warning"
			:closable="false"
			:title="$t('语言字典未配置，请到系统管理 → 字典管理维护 cms_lang')"
		/>
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-multi-delete-btn />
			<cl-flex1 />
			<cl-search-key :placeholder="$t('搜索站点名称 / 标识')" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table">
			<template #column-__lang="{ scope }">
				<el-button link type="primary" @click="openNames(scope.row)">
					{{ t('名称') }}
				</el-button>
			</template>
		</cl-table>
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />

		<!-- 站点名称/SEO 按语言区分，默认语言的名称存在 cms_site.name 上 -->
		<el-dialog v-model="langVisible" :title="t('多语言名称与 SEO')" width="680px">
			<el-alert
				v-if="!langRows.length"
				type="info"
				:closable="false"
				:title="t('该站点未启用多语言，请先在站点设置里勾选启用语言')"
			/>
			<el-form v-else label-width="120px">
				<el-tabs v-model="langTab">
					<el-tab-pane
						v-for="row in langRows"
						:key="row.lang"
						:label="row.label"
						:name="row.lang"
					>
						<el-form-item :label="t('站点名称')">
							<el-input v-model="row.name" :placeholder="langSite?.name" />
						</el-form-item>
						<el-form-item :label="t('SEO 标题')">
							<el-input v-model="row.title" />
						</el-form-item>
						<el-form-item :label="t('SEO 关键词')">
							<el-input v-model="row.keywords" />
						</el-form-item>
						<el-form-item :label="t('SEO 描述')">
							<el-input v-model="row.description" type="textarea" :rows="3" />
						</el-form-item>
					</el-tab-pane>
				</el-tabs>
			</el-form>
			<template #footer>
				<el-button @click="langVisible = false">{{ t('取消') }}</el-button>
				<el-button type="primary" :loading="langSaving" @click="saveNames">
					{{ t('保存') }}
				</el-button>
			</template>
		</el-dialog>
	</cl-crud>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-site' });

import { ref, reactive } from 'vue';
import { ElMessage } from 'element-plus';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { useCool } from '/@/cool';
import { t } from '/@/plugins/i18n';
import { useCmsLang } from '../hooks/use-cms-lang';

const { service } = useCool();
const api = (service as any).cms.site;

const { langOptions, isEmpty, fallbackOf } = useCmsLang();

const statusOptions = [
	{ label: t('禁用'), value: 0 },
	{ label: t('启用'), value: 1 }
];

const Table = useTable({
	columns: [
		{ type: 'selection' },
		{ label: t('站点名称'), prop: 'name', minWidth: 160 },
		{ label: t('站点标识'), prop: 'code', minWidth: 140 },
		{ label: t('绑定域名'), prop: 'domain', minWidth: 180 },
		{
			label: t('默认语言'),
			prop: 'defaultLang',
			// cl-table 列 dict 不接受 computed（内部 cloneDeep 会定格空数组），
			// 这里用 formatter 在渲染时实时查字典，字典刷新后自动跟随。
			formatter(_row: any, _col: any, val: any) {
				const hit = langOptions.value.find(o => o.value === String(val ?? ''));
				return hit ? hit.label : val ?? '';
			},
			width: 120
		},
		{ label: t('主题'), prop: 'theme', minWidth: 120 },
		{
			label: t('状态'),
			prop: 'status',
			dict: statusOptions,
			width: 100
		},
		{ label: t('排序'), prop: 'orderNum', width: 90, sortable: 'desc' },
		{ label: t('创建时间'), prop: 'createTime', minWidth: 170 },
		{ label: t('多语言'), prop: '__lang', width: 100 },
		{ type: 'op', width: 160, buttons: ['edit', 'delete'] }
	]
});

const Upsert = useUpsert({
	dialog: { width: '640px' },
	items: [
		{
			label: t('站点名称'),
			prop: 'name',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: t('站点标识'),
			prop: 'code',
			required: true,
			component: { name: 'el-input' }
		},
		{
			label: t('绑定域名'),
			prop: 'domain',
			component: { name: 'el-input' }
		},
		{
			label: 'Logo',
			prop: 'logo',
			component: { name: 'cl-upload', props: { limit: 1 } }
		},
		{
			label: t('默认语言'),
			prop: 'defaultLang',
			value: 'zh-cn',
			component: { name: 'cl-select', props: { options: langOptions } }
		},
		{
			label: t('启用语言'),
			prop: 'langs',
			component: {
				name: 'cl-select',
				props: { options: langOptions, multiple: true, clearable: true }
			}
		},
		{
			label: t('主题模板'),
			prop: 'theme',
			component: { name: 'el-input' }
		},
		{
			label: t('站点SEO'),
			prop: 'seo',
			component: {
				name: 'el-input',
				props: {
					type: 'textarea',
					rows: 3,
					placeholder: t('JSON 格式的 SEO 配置')
				}
			}
		},
		{
			label: t('状态'),
			prop: 'status',
			value: 1,
			component: { name: 'cl-select', props: { options: statusOptions } }
		},
		{
			label: t('排序'),
			prop: 'orderNum',
			value: 1,
			component: { name: 'el-input-number', props: { min: 1 } }
		},
		{
			label: t('备注'),
			prop: 'remark',
			component: { name: 'el-input', props: { type: 'textarea', rows: 3 } }
		}
	],
	onSubmit(data, { next }) {
		const payload = { ...data };
		if (typeof payload.seo === 'string') {
			try {
				payload.seo = payload.seo ? JSON.parse(payload.seo) : null;
			} catch (e) {
				payload.seo = null;
			}
		}
		// 站点启用语言为空时兜底：优先站点默认语言，其次字典首项，最后 zh-cn（AC-4）
		if (!payload.langs || payload.langs.length === 0) {
			payload.langs = fallbackOf(payload.defaultLang ? [payload.defaultLang] : undefined);
		}
		next(payload);
	}
});

// ---- 站点多语言名称 ----
const langVisible = ref(false);
const langSaving = ref(false);
const langTab = ref('');
const langSite = ref<any>(null);
const langRows = reactive<any[]>([]) as any[];

async function openNames(row: any) {
	langSite.value = row;
	const langs: string[] = (row.langs || []).length
		? row.langs
		: [row.defaultLang].filter(Boolean);
	langRows.splice(
		0,
		langRows.length,
		...langs.map(lang => ({
			lang,
			label:
				langOptions.value.find(o => o.value === lang)?.label ||
				lang,
			name: '',
			title: '',
			keywords: '',
			description: ''
		}))
	);
	langTab.value = langs[0] || '';
	langVisible.value = true;
	try {
		const names = await api['names/detail']({ siteId: row.id });
		for (const item of langRows) {
			const hit = names && names[item.lang];
			if (hit) {
				item.name = hit.name || '';
				item.title = hit.title || '';
				item.keywords = hit.keywords || '';
				item.description = hit.description || '';
			}
		}
	} catch (e) {
		ElMessage.error(t('多语言名称加载失败'));
	}
}

async function saveNames() {
	langSaving.value = true;
	try {
		const names: Record<string, any> = {};
		for (const item of langRows) {
			names[item.lang] = {
				name: item.name,
				title: item.title,
				keywords: item.keywords,
				description: item.description
			};
		}
		await api.names({ siteId: langSite.value.id, names });
		ElMessage.success(t('保存成功'));
		langVisible.value = false;
	} catch (e) {
		ElMessage.error(t('保存失败'));
	} finally {
		langSaving.value = false;
	}
}

// cl-crud 首次挂载不会自动请求，必须显式 refresh，否则首屏列表为空（BUG-6）
const Crud = useCrud({ service: api }, app => {
	app.refresh();
});
</script>
