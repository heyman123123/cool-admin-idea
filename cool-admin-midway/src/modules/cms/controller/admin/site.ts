import { Body, Post } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { CmsSiteEntity } from '../../entity/site';
import { CmsSiteService } from '../../service/site';

/**
 * 后台-CMS 站点
 * 额外提供站点名称/SEO 的多语言维护：
 * POST /admin/cms/site/names/detail { siteId }
 * POST /admin/cms/site/names        { siteId, names: { 'zh-cn': {...}, en: {...} } }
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
export class AdminCmsSiteController extends BaseController {
  @Post('/names/detail', { summary: '站点多语言名称' })
  async namesDetail(@Body() body: any) {
    const siteId = Number(body && body.siteId);
    if (!siteId) {
      return this.fail('缺少 siteId');
    }
    const service = this.service as CmsSiteService;
    await service.assertSiteAccess(this.baseCtx, siteId);
    return this.ok(await service.getSiteNames(siteId));
  }

  @Post('/names', { summary: '保存站点多语言名称' })
  async saveNames(@Body() body: any) {
    const siteId = Number(body && body.siteId);
    if (!siteId) {
      return this.fail('缺少 siteId');
    }
    return this.ok(
      await (this.service as CmsSiteService).saveSiteNames(
        this.baseCtx,
        siteId,
        body.names || {}
      )
    );
  }
}
