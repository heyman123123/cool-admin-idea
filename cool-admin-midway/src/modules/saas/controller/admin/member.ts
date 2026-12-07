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
    where: (ctx: any) => {
      const ids = ctx && ctx.cmsSiteIds;
      if (!ids || ids === 'ALL') return [];
      return [
        [
          'a.siteId IN (:...cmsSiteIds)',
          { cmsSiteIds: ids.length ? ids : [-1] },
          true,
        ],
      ];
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
