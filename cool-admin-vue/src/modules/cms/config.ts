import { type ModuleConfig } from '/@/cool';
import { t } from '/@/plugins/i18n';

export default (): ModuleConfig => {
	return {
		views: [
			{
				meta: { label: t('站点管理') },
				path: '/cms/site',
				component: () => import('./views/site.vue')
			},
			{
				meta: { label: t('栏目管理') },
				path: '/cms/channel',
				component: () => import('./views/channel.vue')
			},
			{
				meta: { label: t('内容模型') },
				path: '/cms/model',
				component: () => import('./views/model.vue')
			},
			{
				meta: { label: t('文章管理') },
				path: '/cms/article',
				component: () => import('./views/article.vue')
			},
			{
				meta: { label: t('审核工作台') },
				path: '/cms/review',
				component: () => import('./views/review.vue')
			},
			{
				meta: { label: t('分发记录') },
				path: '/cms/distribution',
				component: () => import('./views/distribution.vue')
			}
		]
	};
};
