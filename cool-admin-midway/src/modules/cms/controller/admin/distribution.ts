import { Get } from '@midwayjs/core';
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
}