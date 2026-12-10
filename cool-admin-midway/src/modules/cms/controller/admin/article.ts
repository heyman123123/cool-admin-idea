import { Get, Post } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { CmsArticleEntity } from '../../entity/article';
import { CmsArticleService } from '../../service/article';
import { buildSiteWhereFromCtx } from '../../service/site';

/**
 * 后台-CMS 文章
 */
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: CmsArticleEntity,
  service: CmsArticleService,
  insertParam: (ctx: any) => ({ siteId: ctx.cmsSiteId }),
  listQueryOp: {
    where: (ctx: any) => buildSiteWhereFromCtx(ctx),
    addOrderBy: { id: 'DESC' },
  },
})
export class AdminCmsArticleController extends BaseController {
  @Post('/save', { summary: '保存文章（含多语言翻译）' })
  async save() {
    const body = this.baseCtx.request.body;
    return this.ok(
      await (this.service as CmsArticleService).saveWithLangs(
        body,
        this.baseCtx
      )
    );
  }

  @Get('/detail', { summary: '文章详情（含翻译与分发）' })
  async detail() {
    const { id } = this.baseCtx.query;
    return this.ok(
      await (this.service as CmsArticleService).detail(Number(id), this.baseCtx)
    );
  }

  @Post('/transition', { summary: '状态流转' })
  async transition() {
    const { id, action, payload } = this.baseCtx.request.body as any;
    return this.ok(
      await (this.service as CmsArticleService).transition(
        Number(id),
        action,
        payload,
        this.baseCtx
      )
    );
  }

  @Get('/versions', { summary: '版本历史' })
  async versions() {
    const { id } = this.baseCtx.query;
    return this.ok(
      await (this.service as CmsArticleService).versions(
        Number(id),
        this.baseCtx
      )
    );
  }

  @Post('/rollback', { summary: '回滚版本' })
  async rollback() {
    const { id, versionId } = this.baseCtx.request.body as any;
    await (this.service as CmsArticleService).rollback(
      Number(id),
      Number(versionId),
      this.baseCtx
    );
    return this.ok();
  }

  @Post('/distribute', { summary: '分发到多站点' })
  async distribute() {
    const { id, siteIds, channelId } = this.baseCtx.request.body as any;
    await (this.service as CmsArticleService).distribute(
      Number(id),
      siteIds,
      this.baseCtx,
      channelId
    );
    return this.ok();
  }

  @Get('/review/queue', { summary: '审核工作台-待审队列' })
  async reviewQueue() {
    return this.ok(
      await (this.service as CmsArticleService).reviewQueue(this.baseCtx.query)
    );
  }

  @Get('/review/stats', { summary: '审核工作台-各状态数量' })
  async reviewStats() {
    return this.ok(
      await (this.service as CmsArticleService).reviewStats()
    );
  }

  @Post('/review/batch', { summary: '审核工作台-批量通过/驳回' })
  async reviewBatch() {
    const { ids, action, payload } = this.baseCtx.request.body as any;
    return this.ok(
      await (this.service as CmsArticleService).batchReview(
        ids,
        action,
        payload,
        this.baseCtx
      )
    );
  }
}
