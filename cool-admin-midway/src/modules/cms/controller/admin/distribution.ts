import { Body, Get, Post } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { CmsArticleSiteEntity } from '../../entity/article_site';
import { CmsDistributionService } from '../../service/distribution';

/**
 * 后台-CMS 分发记录
 * 只读：分发由文章发布流程写入，后台不直接改，避免绕过状态机。
 */
@CoolController({
  api: [],
  entity: CmsArticleSiteEntity,
  service: CmsDistributionService,
})
export class AdminCmsDistributionController extends BaseController {
  @Get('/page', { summary: '分发记录分页（含文章标题与站点名）' })
  async page() {
    const query = this.baseCtx.query;
    return this.ok(
      await (this.service as CmsDistributionService).page(query, this.baseCtx)
    );
  }

  @Post('/retry', { summary: '重试分发（源文章已发布时重新上线）' })
  async retry(@Body() body: any) {
    return this.ok(
      await (this.service as CmsDistributionService).retry(
        Number(body && body.id),
        this.baseCtx
      )
    );
  }

  @Post('/withdraw', { summary: '撤回分发（目标站点下线该文章）' })
  async withdraw(@Body() body: any) {
    return this.ok(
      await (this.service as CmsDistributionService).withdraw(
        Number(body && body.id),
        this.baseCtx
      )
    );
  }
}