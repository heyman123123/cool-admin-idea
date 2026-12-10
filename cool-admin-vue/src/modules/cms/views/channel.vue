<template>
	<div class="p-3">
		<cms-site-switch @change="onSiteChange" />

		<el-alert
			v-if="isEmpty"
			class="mb-3"
			type="warning"
			:closable="false"
			:title="$t('语言字典未配置，请到系统管理 → 字典管理维护 cms_lang')"
		/>

		<el-card shadow="never">
			<div class="toolbar">
				<el-select v-model="lang" style="width: 160px" @change="load">
					<el-option
						v-for="l in langOptions"
						:key="l.value"
						:label="l.label"
						:value="l.value"
					/>
				</el-select>
				<el-button type="primary" @click="openAdd()">{{ $t('新增栏目') }}</el-button>
				<el-button @click="load">{{ $t('刷新') }}</el-button>
			</div>

			<el-table
				v-loading="loading"
				:data="tree"
				row-key="id"
				:tree-props="{ children: 'children' }"
				border
				default-expand-all
			>
				<el-table-column prop="name" :label="$t('栏目名称')" min-width="180" />
				<el-table-column prop="code" :label="$t('编码')" min-width="140" />
				<el-table-column :label="$t('类型')" width="100">
					<template #default="{ row }">
						{{ typeLabel(row.type) }}
					</template>
				</el-table-column>
				<el-table-column prop="path" :label="$t('访问路径')" min-width="140" />
				<el-table-column :label="$t('显示')" width="80">
					<template #default="{ row }">
						<el-tag :type="row.isShow ? 'success' : 'info'" effect="plain">
							{{ row.isShow ? $t('显示') : $t('隐藏') }}
						</el-tag>
					</template>
				</el-table-column>
				<el-table-column :label="$t('操作')" width="180">
					<template #default="{ row }">
						<el-button link type="primary" @click="openEdit(row)">
							编辑
						</el-button>
						<el-button link type="danger" @click="remove(row)">
							删除
						</el-button>
					</template>
				</el-table-column>
			</el-table>
		</el-card>

		<el-dialog v-model="visible" :title="form.id ? $t('编辑栏目') : $t('新增栏目')" width="620px">
			<el-form :model="form" label-width="100px">
				<el-form-item :label="$t('上级栏目')">
					<el-select v-model="form.parentId" clearable style="width: 100%">
						<el-option :label="$t('顶级栏目')" :value="0" />
						<el-option
							v-for="c in flatOptions"
							:key="c.id"
							:label="c.name || c.code"
							:value="c.id"
						/>
					</el-select>
				</el-form-item>
				<el-form-item :label="$t('栏目编码')" required>
					<el-input v-model="form.code" />
				</el-form-item>
				<el-form-item :label="$t('栏目类型')">
					<el-select v-model="form.type" style="width: 100%">
						<el-option
							v-for="t in typeOptions"
							:key="t.value"
							:label="t.label"
							:value="t.value"
						/>
					</el-select>
				</el-form-item>
				<el-form-item :label="$t('栏目名称')">
					<el-input v-model="form.name" />
				</el-form-item>
				<el-form-item :label="$t('访问路径')">
					<el-input v-model="form.path" />
				</el-form-item>
				<el-form-item :label="$t('排序')">
					<el-input-number v-model="form.orderNum" :min="1" />
				</el-form-item>
				<el-form-item :label="$t('显示')">
					<el-switch v-model="form.isShow" :active-value="1" :inactive-value="0" />
				</el-form-item>
				<el-form-item :label="$t('状态')">
					<el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
				</el-form-item>
			</el-form>
			<template #footer>
				<el-button @click="visible = false">{{ $t('取消') }}</el-button>
				<el-button type="primary" @click="save">{{ $t('保存') }}</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script lang="ts" setup>
defineOptions({ name: 'cms-channel' });

import { ref, onMounted, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useCool } from '/@/cool';
import { t } from '/@/plugins/i18n';
import CmsSiteSwitch from '../components/site-switch.vue';
import { useCmsSite } from '../hooks/use-cms-site';
import { useCmsLang } from '../hooks/use-cms-lang';

const { service } = useCool();
const api = (service as any).cms.channel;
const { currentId } = useCmsSite();
const { langOptions, isEmpty } = useCmsLang();

const tree = ref<any[]>([]);
const loading = ref(false);
const lang = ref('zh-cn');
const visible = ref(false);
const form = ref<any>({});

const typeOptions = computed(() => [
	{ label: t('列表'), value: 'list' },
	{ label: t('单页'), value: 'single' },
	{ label: t('外链'), value: 'link' }
]);

function typeLabel(type: string) {
	return typeOptions.value.find(o => o.value === type)?.label || type;
}

const flatOptions = computed(() => {
	const out: any[] = [];
	const walk = (nodes: any[]) => {
		for (const n of nodes) {
			out.push({ id: n.id, name: n.name, code: n.code });
			if (n.children?.length) walk(n.children);
		}
	};
	walk(tree.value);
	return out;
});

async function load() {
	if (!currentId.value) return;
	loading.value = true;
	try {
		tree.value = await api.tree({ siteId: currentId.value, lang: lang.value });
	} finally {
		loading.value = false;
	}
}

function onSiteChange() {
	load();
}

function openAdd() {
	form.value = {
		siteId: currentId.value,
		parentId: 0,
		code: '',
		type: 'list',
		name: '',
		path: '',
		orderNum: 1,
		isShow: 1,
		status: 1
	};
	visible.value = true;
}

function openEdit(row: any) {
	form.value = {
		id: row.id,
		siteId: row.siteId,
		parentId: row.parentId,
		code: row.code,
		type: row.type,
		name: row.name,
		path: row.path,
		orderNum: row.orderNum,
		isShow: row.isShow,
		status: row.status
	};
	visible.value = true;
}

async function save() {
	const { name, path, ...channel } = form.value;
	await api.save({
		channel,
		langs: { [lang.value]: { name, path } }
	});
	ElMessage.success(t('已保存'));
	visible.value = false;
	load();
}

async function remove(row: any) {
	await ElMessageBox.confirm(
		t('确认删除栏目「{name}」？', { name: row.name || row.code }),
		t('提示'),
		{ type: 'warning' }
	);
	await api.delete([row.id]);
	ElMessage.success(t('已删除'));
	load();
}

onMounted(async () => {
	await useCmsSite().load();
	load();
});
</script>

<style lang="scss" scoped>
.toolbar {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
}
</style>
