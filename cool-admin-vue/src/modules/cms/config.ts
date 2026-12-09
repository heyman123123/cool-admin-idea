import { type ModuleConfig } from '/@/cool';

export default (): ModuleConfig => {
	return {
		views: [
			{
				meta: { label: '站点管理' },
				path: '/cms/site',
				component: () => import('./views/site.vue')
			},
			{
				meta: { label: '栏目管理' },
				path: '/cms/channel',
				component: () => import('./views/channel.vue')
			},
			{
				meta: { label: '内容模型' },
				path: '/cms/model',
				component: () => import('./views/model.vue')
			},
			{
				meta: { label: '文章管理' },
				path: '/cms/article',
				component: () => import('./views/article.vue')
			},
			{
				meta: { label: '审核工作台' },
				path: '/cms/review',
				component: () => import('./views/review.vue')
			},
			{
				meta: { label: '分发记录' },
				path: '/cms/distribution',
				component: () => import('./views/distribution.vue')
			}
		]
	};
};
