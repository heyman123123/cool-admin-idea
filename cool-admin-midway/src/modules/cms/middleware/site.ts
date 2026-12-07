import { Inject, Middleware } from '@midwayjs/core';
import { NextFunction, Context } from '@midwayjs/koa';
import { IMiddleware } from '@midwayjs/core';
import { CmsSiteService } from '../service/site';

/**
 * CMS 站点中间件：仅对 /admin/cms/** 生效
 * - open 路由（ctx.admin 为空）直通
 * - 解析 x-cms-site-id，越权 403，通过则挂 ctx.cmsSiteId / ctx.cmsSiteIds
 */
@Middleware()
export class CmsSiteMiddleware implements IMiddleware<Context, NextFunction> {
  @Inject()
  cmsSiteService: CmsSiteService;

  resolve() {
    return async (ctx: any, next: NextFunction) => {
      const url = (ctx.url || '').split('?')[0];
      if (!ctx.admin || !url.includes('/admin/cms/')) {
        return next();
      }
      await this.cmsSiteService.resolveSiteContext(ctx);
      return next();
    };
  }
}
