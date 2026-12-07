<template>
	<cl-crud ref="Crud">
		<cl-row>
			<cl-refresh-btn />
			<cl-add-btn />
			<cl-flex1 />
			<cl-search-key placeholder="搜索渠道代码/名称" />
		</cl-row>

		<cl-row>
			<cl-table ref="Table" />
		</cl-row>

		<cl-row>
			<cl-flex1 />
			<cl-pagination />
		</cl-row>

		<cl-upsert ref="Upsert" />
	</cl-crud>

	<el-dialog v-model="secretVisible" title="设置渠道密钥" width="560px">
		<el-form label-width="90px">
			<el-form-item label="渠道">{{ secretForm.code }}</el-form-item>
			<el-form-item label="密钥配置">
				<el-input
					v-model="secretForm.secretConfig"
					type="textarea"
					:rows="6"
					placeholder='JSON，如 {"apiKey":"xxx","webhookSecret":"yyy"}'
				/>
			</el-form-item>
		</el-form>
		<template #footer>
			<el-button @click="secretVisible = false">取消</el-button>
			<el-button type="primary" :loading="saving" @click="saveSecret">保存</el-button>
		</template>
	</el-dialog>
</template>

<script lang="ts" setup>
defineOptions({ name: 'pay-channel' });

import { reactive, ref } from 'vue';
import { useCrud, useTable, useUpsert } from '@cool-vue/crud';
import { ElMessage } from 'element-plus';
import { payApi } from '../../service';
import { dictArray } from '../../utils';

const Crud = useCrud({ service: payApi.channel }, app => app.refresh());

const secretVisible = ref(false);
const saving = ref(false);
const secretForm = reactive({ id: 0, code: '', secretConfig: '' });

const Table = useTable({
	columns: [
		{ label: '渠道代码', prop: 'code', width: 120 },
		{ label: '名称', prop: 'name', minWidth: 140 },
		{ label: '类型', prop: 'type', width: 100 },
		{
			label: '状态',
			prop: 'status',
			width: 100,
			dict: dictArray({ 0: { label: '禁用', type: 'info' }, 1: { label: '启用', type: 'success' } }),
			dictColor: true
		},
		{ label: '优先级', prop: 'priority', width: 90 },
		{ label: '备注', prop: 'remark', minWidth: 160, showOverflowTooltip: true },
		{
			label: '操作',
			type: 'op',
			width: 240,
			buttons: [
				'edit',
				'delete',
				{
					label: '设置密钥',
					type: 'primary',
					onClick({ scope }: any) {
						secretForm.id = scope.id;
						secretForm.code = scope.code;
						secretForm.secretConfig = '';
						secretVisible.value = true;
					}
				},
				{
					label: '测试',
					type: 'success',
					onClick({ scope }: any) {
						payApi.channel.request({ url: '/test', method: 'post', data: { code: scope.code } })
							.then(res => ElMessage.success((res as any)?.message || '连通正常'))
							.catch(err => ElMessage.error(err?.message || '测试失败'));
					}
				}
			]
		}
	]
});

const Upsert = useUpsert({
	dialog: { width: '720px' },
	items: [
		{ prop: 'code', label: '渠道代码', span: 12, required: true, component: { name: 'el-input' } },
		{ prop: 'name', label: '名称', span: 12, required: true, component: { name: 'el-input' } },
		{ prop: 'type', label: '类型', span: 12, component: { name: 'el-input', props: { placeholder: 'creem' } } },
		{
			prop: 'status',
			label: '状态',
			span: 12,
			value: 1,
			component: {
				name: 'el-radio-group',
				options: [
					{ label: '启用', value: 1 },
					{ label: '禁用', value: 0 }
				]
			}
		},
		{
			prop: 'priority',
			label: '优先级',
			span: 12,
			value: 0,
			component: { name: 'el-input-number', props: { min: 0 } }
		},
		{
			prop: 'extraConfig',
			label: '扩展配置',
			span: 24,
			component: { name: 'el-input', props: { type: 'textarea', rows: 3, placeholder: 'JSON' } }
		},
		{ prop: 'remark', label: '备注', span: 24, component: { name: 'el-input', props: { type: 'textarea', rows: 2 } } }
	]
});

async function saveSecret() {
	saving.value = true;
	try {
		await payApi.channel.request({
			url: '/setSecret',
			method: 'post',
			data: { id: secretForm.id, secretConfig: secretForm.secretConfig }
		});
		ElMessage.success('密钥已加密保存');
		secretVisible.value = false;
	} catch (err: any) {
		ElMessage.error(err?.message || '保存失败');
	} finally {
		saving.value = false;
	}
}
</script>
