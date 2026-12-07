<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<el-button type="primary" @click="openEditor()">新增规则</el-button>
			<cl-flex1 />
			<cl-search-key placeholder="搜索规则名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>
	</cl-crud>

	<el-dialog
		v-model="dialogVisible"
		:title="form.id ? '编辑分账规则' : '新增分账规则'"
		width="min(960px, 94vw)"
	>
		<el-form label-width="90px">
			<el-row :gutter="12">
				<el-col :span="12">
					<el-form-item label="规则名称" required>
						<el-input v-model="form.name" placeholder="如 平台-商户分账" />
					</el-form-item>
				</el-col>
				<el-col :span="12">
					<el-form-item label="适用层级">
						<el-select v-model="form.scopeType" placeholder="选择">
							<el-option label="商户" :value="1" />
							<el-option label="门店" :value="2" />
							<el-option label="商品" :value="3" />
						</el-select>
					</el-form-item>
				</el-col>
			</el-row>
			<el-form-item label="分账明细" label-position="top">
				<pay-split-rule-editor v-model="form.items" />
			</el-form-item>
		</el-form>
		<template #footer>
			<el-button @click="dialogVisible = false">取消</el-button>
			<el-button type="primary" :loading="saving" @click="save">保存</el-button>
		</template>
	</el-dialog>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-split-rule' });

import { reactive, ref } from 'vue';
import { useCrud, useTable } from '@cool-vue/crud';
import { ElMessage, ElMessageBox } from 'element-plus';
import { payApi } from '../../service';
import { dictArray } from '../../utils';
import PaySplitRuleEditor from '../../components/split-rule-editor.vue';

const Crud = useCrud({ service: payApi.splitRule }, app => app.refresh());

const dialogVisible = ref(false);
const saving = ref(false);
const form = reactive<any>({ id: 0, name: '', scopeType: 1, items: [] });

const Table = useTable({
	columns: [
		{ label: '规则编号', prop: 'ruleNo', minWidth: 150 },
		{ label: '名称', prop: 'name', minWidth: 160 },
		{ label: '适用层级', prop: 'scopeType', width: 100 },
		{ label: '优先级', prop: 'priority', width: 90 },
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray({ 0: { label: '禁用', type: 'info' }, 1: { label: '启用', type: 'success' } }),
			dictColor: true
		},
		{
			label: '操作',
			type: 'op',
			width: 200,
			buttons: [
				{
					label: '配置分项',
					type: 'primary',
					onClick({ scope }: any) {
						openEditor(scope);
					}
				},
				{
					label: '删除',
					type: 'danger',
					onClick({ scope }: any) {
						ElMessageBox.confirm(`确认删除规则 ${scope.name}？`, '提示', { type: 'warning' })
							.then(() => payApi.splitRule.delete({ ids: [scope.id] }))
							.then(() => {
								ElMessage.success('已删除');
								Crud.value?.refresh();
							})
							.catch(() => null);
					}
				}
			]
		}
	]
});

async function openEditor(row?: any) {
	form.id = row?.id || 0;
	form.name = row?.name || '';
	form.scopeType = row?.scopeType || 1;
	form.items = [];
	if (row?.id) {
		const res: any = await payApi.splitRule.request({
			url: '/items',
			method: 'get',
			params: { ruleId: row.id }
		});
		form.items = (res?.data || res || []).map((e: any) => ({
			receiverId: e.receiverId,
			receiverName: e.receiverName,
			method: e.method,
			value: e.value,
			priority: e.priority
		}));
	}
	dialogVisible.value = true;
}

async function save() {
	if (!form.name) return ElMessage.warning('请填写规则名称');
	saving.value = true;
	try {
		await payApi.splitRule.request({
			url: '/save',
			method: 'post',
			data: {
				rule: { id: form.id, name: form.name, scopeType: form.scopeType },
				items: form.items
			}
		});
		ElMessage.success('保存成功');
		dialogVisible.value = false;
		Crud.value?.refresh();
	} catch (err: any) {
		ElMessage.error(err?.message || '保存失败');
	} finally {
		saving.value = false;
	}
}
</script>
