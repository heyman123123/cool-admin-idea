import { type ModuleConfig } from '/@/cool';

export default (): ModuleConfig => {
	return {
		order: 2,
		views: [
			{
				path: '/saas/member',
				meta: { label: '站点会员', keepAlive: true },
				component: () => import('./views/member.vue')
			}
		]
	};
};
