import { ModuleConfig } from '@cool-midway/core';
import { SaasMiddleware } from './middleware/auth';

/** SaaS 站点会员模块配置。 */
export default () => {
  return {
    name: '站点会员',
    description: '按 CMS 站点隔离的会员、JWT 认证与可扩展角色能力',
    middlewares: [SaasMiddleware],
  } as ModuleConfig;
};
