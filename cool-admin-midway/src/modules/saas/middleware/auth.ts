import { Config, Inject, Middleware } from '@midwayjs/core';
import { Context, NextFunction } from '@midwayjs/koa';
import { IMiddleware } from '@midwayjs/core';
import { CoolCommException } from '@cool-midway/core';
import * as jwt from 'jsonwebtoken';
import { SaasAuthService } from '../service/auth';
import { CmsSiteService } from '../../cms/service/site';

@Middleware()
export class SaasMiddleware implements IMiddleware<Context, NextFunction> {
  @Config('module.base') baseConfig: any;
  @Inject() authService: SaasAuthService;
  @Inject() cmsSiteService: CmsSiteService;

  resolve() {
    return async (ctx: any, next: NextFunction) => {
      const url = (ctx.url || '').split('?')[0];
      if (!url.includes('/app/saas/') && !url.includes('/admin/saas/'))
        return next();
      if (url.includes('/admin/saas/')) {
        await this.cmsSiteService.resolveSiteContext(ctx);
        return next();
      }
      if (/\/auth\/(register|login|refresh|logout)$/.test(url)) return next();
      const token = String(ctx.get('Authorization') || '').replace(
        /^Bearer\s+/i,
        ''
      );
      let claims: any;
      try {
        claims = jwt.verify(token, this.baseConfig.jwt.secret);
      } catch {
        throw new CoolCommException('登录失效', 401);
      }
      const siteId = Number(ctx.get('x-site-id') || ctx.query.siteId);
      if (
        claims.type !== 'saas-access' ||
        !siteId ||
        Number(claims.siteId) !== siteId
      )
        throw new CoolCommException('登录失效或站点不匹配', 401);
      ctx.saas = { memberId: Number(claims.memberId), siteId };
      return next();
    };
  }
}
