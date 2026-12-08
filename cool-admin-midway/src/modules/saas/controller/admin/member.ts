import { Body, Inject, Post } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { SaasMemberEntity } from '../../entity/member';
import { SaasAuthService } from '../../service/auth';

@CoolController({
  api: ['info', 'page', 'update'],
  entity: SaasMemberEntity,
  infoIgnoreProperty: ['passwordHash'],
  pageQueryOp: {
    select: [
      'a.id',
      'a.siteId',
      'a.username',
      'a.phone',
      'a.email',
      'a.nickname',
      'a.profile',
      'a.status',
      'a.lastLoginTime',
      'a.createTime',
      'a.updateTime',
    ],
    // 关键字搜索用户名列（框架按 keyWord 参数生成 LIKE 条件）
    keyWordLikeFields: ['a.username', 'a.phone', 'a.email', 'a.nickname'],
    where: (ctx: any) => {
      const wheres: any[] = [];
      // 站点筛选：后台下拉传 siteId，需在数据权限之外再收窄
      const siteId = Number(ctx?.request?.body?.siteId);
      if (siteId) {
        wheres.push(['a.siteId = :querySiteId', { querySiteId: siteId }, true]);
      }
      // 状态筛选：0（禁用）也必须生效，不能用 truthy 判断
      const status = ctx?.request?.body?.status;
      if ([0, 1, '0', '1'].includes(status)) {
        wheres.push([
          'a.status = :queryStatus',
          { queryStatus: Number(status) },
          true,
        ]);
      }
      const ids = ctx && ctx.cmsSiteIds;
      if (ids && ids !== 'ALL') {
        wheres.push([
          'a.siteId IN (:...cmsSiteIds)',
          { cmsSiteIds: ids.length ? ids : [-1] },
          true,
        ]);
      }
      return wheres;
    },
  },
  before: (ctx: any) => {
    if (ctx.request.body?.data) delete ctx.request.body.data.passwordHash;
  },
})
export class AdminSaasMemberController extends BaseController {
  @Inject() authService: SaasAuthService;
  @Inject() ctx: any;
  @Post('/resetPassword')
  async resetPassword(@Body() data: any) {
    const siteId = Number(data.siteId || this.ctx.cmsSiteId);
    await this.authService.assertSite(siteId);
    const ids = this.ctx.cmsSiteIds;
    if (ids !== 'ALL' && (!Array.isArray(ids) || !ids.includes(siteId)))
      return this.fail('无权访问该站点');
    return this.ok(
      await this.authService.resetPassword(
        Number(data.id),
        siteId,
        data.password
      )
    );
  }
}
