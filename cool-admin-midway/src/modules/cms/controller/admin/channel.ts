import { Get, Post } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { CmsChannelEntity } from '../../entity/channel';
import { CmsChannelService } from '../../service/channel';
import { buildSiteWhereFromCtx } from '../../service/site';

/**
 * 后台-CMS 栏目
 */
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: CmsChannelEntity,
  service: CmsChannelService,
  insertParam: (ctx: any) => ({ siteId: ctx.cmsSiteId }),
  listQueryOp: {
    where: (ctx: any) => buildSiteWhereFromCtx(ctx),
    addOrderBy: { orderNum: 'ASC' },
  },
  pageQueryOp: {
    where: (ctx: any) => buildSiteWhereFromCtx(ctx),
    addOrderBy: { orderNum: 'ASC' },
  },
})
export class AdminCmsChannelController extends BaseController {
  @Post('/save', { summary: '保存栏目（含多语言翻译）' })
  async save() {
    const body = this.baseCtx.request.body;
    return this.ok(
      await (this.service as CmsChannelService).saveWithLangs(
        body,
        this.baseCtx
      )
    );
  }

  @Get('/detail', { summary: '栏目详情（含翻译）' })
  async detail() {
    const { id } = this.baseCtx.query;
    return this.ok(
      await (this.service as CmsChannelService).detail(Number(id), this.baseCtx)
    );
  }

  @Get('/tree', { summary: '栏目树' })
  async tree() {
    const { siteId, lang } = this.baseCtx.query;
    return this.ok(
      await (this.service as CmsChannelService).tree(
        Number(siteId),
        lang as string,
        this.baseCtx
      )
    );
  }
}
