import { ModuleConfig } from '@cool-midway/core';
import { CmsSiteMiddleware } from './middleware/site';

/**
 * CMS 多站点内容管理
 */
export default () => {
  return {
    name: '内容管理',
    description:
      'CMS 多站点内容管理：站点/栏目/内容模型/文章多语言/审核发布/定时/分发/站点权限/对外只读API',
    // 中间件
    middlewares: [CmsSiteMiddleware],
    // 模块加载顺序，默认为0，值越大越优先加载
    order: 0,
  } as ModuleConfig;
};
