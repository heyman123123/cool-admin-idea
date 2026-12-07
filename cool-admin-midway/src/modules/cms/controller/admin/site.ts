import { BaseController, CoolController } from '@cool-midway/core';
import { CmsSiteEntity } from '../../entity/site';
import { CmsSiteService } from '../../service/site';

/**
 * 后台-CMS 站点
 */
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: CmsSiteEntity,
  service: CmsSiteService,
  pageQueryOp: {
    where: (ctx: any) => {
      const siteIds = ctx && ctx.cmsSiteIds;
      if (!siteIds || siteIds === 'ALL') {
        return [];
      }
      return [
        [
          'a.id IN (:...cmsSiteIds)',
          { cmsSiteIds: siteIds.length ? siteIds : [-1] },
          true,
        ],
      ];
    },
    addOrderBy: { orderNum: 'ASC' },
  },
})
export class AdminCmsSiteController extends BaseController {}
