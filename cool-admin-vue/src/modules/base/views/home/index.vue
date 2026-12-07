<template>
	<div class="view-home">
		<el-scrollbar>
			<div class="p-[20px]">
				<div class="welcome">
					<div class="welcome__title">{{ greeting }}，欢迎回来 👋</div>
					<div class="welcome__desc">{{ today }} · 后台管理系统</div>
				</div>

				<div class="section-title">快捷入口</div>
				<el-row :gutter="12">
					<el-col v-for="(item, i) in shortcuts" :key="i" :xs="12" :sm="8" :md="6" :lg="6">
						<div class="shortcut" @click="go(item.path)">
							<div class="shortcut__icon">{{ item.emoji }}</div>
							<div class="shortcut__name">{{ item.name }}</div>
							<div class="shortcut__desc">{{ item.desc }}</div>
						</div>
					</el-col>
				</el-row>

				<div class="section-title">开发提示</div>
				<el-card shadow="never" class="tip">
					<ul>
						<li>
							新增业务模块：后端建 Entity → Controller → 后台「菜单管理 →
							快速创建」自动生成前端 CRUD。
						</li>
						<li>
							模块化开发约定见项目根目录 <b>AGENTS.md</b> 与
							<b>cool-admin-midway/.cursor/rules/ai-coding.mdc</b>。
						</li>
						<li>
							AI 编码参考：
							<a
								href="https://node.cool-admin.com/src/guide/ai.html"
								target="_blank"
								rel="noreferrer"
								>官方文档</a
							>
						</li>
					</ul>
				</el-card>
			</div>
		</el-scrollbar>
	</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';

defineOptions({
	name: 'home'
});

const router = useRouter();

const greeting = computed(() => {
	const h = new Date().getHours();

	if (h < 6) return '凌晨好';
	if (h < 12) return '上午好';
	if (h < 14) return '中午好';
	if (h < 18) return '下午好';

	return '晚上好';
});

const today = computed(() => {
	const d = new Date();
	const w = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];

	return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${w}`;
});

const shortcuts = [
	{ name: '用户管理', desc: '账号与部门', path: '/sys/user', emoji: '👤' },
	{ name: '菜单管理', desc: '菜单与权限', path: '/sys/menu', emoji: '📋' },
	{ name: '参数配置', desc: '系统参数', path: '/sys/param', emoji: '⚙️' },
	{ name: '字典管理', desc: '数据字典', path: '/dict/list', emoji: '📚' },
	{ name: '任务管理', desc: '定时任务', path: '/task/list', emoji: '⏱️' },
	{ name: '请求日志', desc: '接口监控', path: '/sys/log', emoji: '📈' }
];

function go(path: string) {
	router.push(path);
}
</script>

<style lang="scss" scoped>
.view-home {
	height: 100%;

	.welcome {
		padding: 24px 28px;
		border-radius: 12px;
		color: #fff;
		margin-bottom: 24px;
		background: linear-gradient(
			120deg,
			var(--el-color-primary),
			var(--el-color-primary-light-3)
		);

		&__title {
			font-size: 22px;
			font-weight: 600;
		}

		&__desc {
			margin-top: 6px;
			font-size: 13px;
			opacity: 0.9;
		}
	}

	.section-title {
		margin: 8px 0 12px;
		font-size: 15px;
		font-weight: 600;
		color: var(--el-text-color-primary);
	}

	.shortcut {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding: 16px;
		margin-bottom: 12px;
		border-radius: 10px;
		cursor: pointer;
		border: 1px solid var(--el-border-color-extra-light);
		background: var(--el-bg-color);
		transition: all 0.2s;

		&:hover {
			border-color: var(--el-color-primary-light-5);
			box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
			transform: translateY(-2px);
		}

		&__icon {
			margin-bottom: 8px;
			font-size: 22px;
		}

		&__name {
			font-size: 14px;
			font-weight: 600;
			color: var(--el-text-color-primary);
		}

		&__desc {
			margin-top: 2px;
			font-size: 12px;
			color: var(--el-text-color-secondary);
		}
	}

	.tip {
		ul {
			margin: 0;
			padding-left: 18px;
			font-size: 13px;
			line-height: 2;
			color: var(--el-text-color-regular);
		}

		a {
			color: var(--el-color-primary);
		}
	}
}
</style>
