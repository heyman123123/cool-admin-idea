import { type ModuleConfig } from '/@/cool';

/**
 * AI 中台模块
 * - 主路由由后端菜单（menu.json）驱动，此处 views 同时注册一份，便于本地开发直达；
 * - 公共组件全局注册，页面也可按需局部引入。
 */
export default (): ModuleConfig => {
	return {
		order: 1,
		components: [
			import('./components/secret-key-dialog.vue'),
			import('./components/status-tag.vue'),
			import('./components/kpi-card.vue'),
			import('./components/quota-bar.vue')
		],
		views: [
			{
				path: '/ai/dashboard',
				meta: { label: 'AI 中台概览', keepAlive: true },
				component: () => import('./views/dashboard.vue')
			},
			{
				path: '/ai/provider',
				meta: { label: '厂商管理', keepAlive: true },
				component: () => import('./views/provider.vue')
			},
			{
				path: '/ai/channel',
				meta: { label: '渠道管理', keepAlive: true },
				component: () => import('./views/channel.vue')
			},
			{
				path: '/ai/model',
				meta: { label: '模型管理', keepAlive: true },
				component: () => import('./views/model.vue')
			},
			{
				path: '/ai/route',
				meta: { label: '路由策略', keepAlive: true },
				component: () => import('./views/route.vue')
			},
			{
				path: '/ai/team',
				meta: { label: '团队管理', keepAlive: true },
				component: () => import('./views/team.vue')
			},
			{
				path: '/ai/member',
				meta: { label: '成员管理', keepAlive: true },
				component: () => import('./views/member.vue')
			},
			{
				path: '/ai/apikey',
				meta: { label: '平台密钥', keepAlive: true },
				component: () => import('./views/apikey.vue')
			},
			{
				path: '/ai/log',
				meta: { label: '调用日志', keepAlive: true },
				component: () => import('./views/log.vue')
			},
			{
				path: '/ai/report',
				meta: { label: '用量报表', keepAlive: true },
				component: () => import('./views/report.vue')
			}
		]
	};
};
