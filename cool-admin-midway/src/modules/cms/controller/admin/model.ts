import { BaseController, CoolController } from '@cool-midway/core';
import { CmsModelEntity } from '../../entity/model';
import { CmsModelService } from '../../service/model';

/**
 * 后台-CMS 内容模型
 */
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: CmsModelEntity,
  service: CmsModelService,
  pageQueryOp: {
    where: (ctx: any) => {
      const siteIds = ctx && ctx.cmsSiteIds;
      if (!siteIds || siteIds === 'ALL') {
        return [];
      }
      return [
        [
          '(a.siteId = :cmsSiteId OR a.siteId IS NULL)',
          { cmsSiteId: ctx.cmsSiteId },
          true,
        ],
      ];
    },
  },
})
export class AdminCmsModelController extends BaseController {}
