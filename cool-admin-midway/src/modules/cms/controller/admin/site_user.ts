import { Get, Post } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { CmsSiteUserEntity } from '../../entity/site_user';
import { CmsSiteUserService } from '../../service/site_user';

/**
 * 后台-CMS 站点用户授权
 */
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: CmsSiteUserEntity,
  service: CmsSiteUserService,
  pageQueryOp: {
    where: (ctx: any) => {
      const siteIds = ctx && ctx.cmsSiteIds;
      if (!siteIds || siteIds === 'ALL') {
        return [];
      }
      return [
        [
          'a.siteId IN (:...cmsSiteIds)',
          { cmsSiteIds: siteIds.length ? siteIds : [-1] },
          true,
        ],
      ];
    },
  },
})
export class AdminCmsSiteUserController extends BaseController {
  @Post('/assign', { summary: '覆盖授权某站点的用户' })
  async assign() {
    const { siteId, users } = this.baseCtx.request.body as any;
    await (this.service as CmsSiteUserService).assign(
      Number(siteId),
      users,
      this.baseCtx
    );
    return this.ok();
  }

  @Get('/users', { summary: '站点授权用户列表' })
  async users() {
    const { siteId } = this.baseCtx.query;
    return this.ok(
      await (this.service as CmsSiteUserService).users(
        Number(siteId),
        this.baseCtx
      )
    );
  }
}
