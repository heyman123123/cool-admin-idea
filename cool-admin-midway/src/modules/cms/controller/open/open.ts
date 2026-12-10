import { Get, Inject } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { CmsOpenService } from '../../service/open';

/**
 * 对外只读接口（免 token）
 * GET /open/cms/site            站点信息 ?code=xxx
 * GET /open/cms/channel         栏目树   ?code=xxx&lang=zh-cn
 * GET /open/cms/article         文章列表 ?code=xxx&lang=&channelCode=&page=&size=
 * GET /open/cms/article/detail  文章详情 ?code=xxx&lang=&id= 或 &slug=
 */
@CoolController({ prefix: '/open/cms', description: 'CMS 对外只读接口' })
export class OpenCmsController extends BaseController {
  @Inject()
  cmsOpenService: CmsOpenService;

  @Get('/site', { summary: '站点信息' })
  async site() {
    const { code, lang } = this.baseCtx.query;
    return this.ok(
      await this.cmsOpenService.getSite(code as string, lang as string)
    );
  }

  @Get('/channel', { summary: '栏目树' })
  async channel() {
    const { code, lang } = this.baseCtx.query;
    return this.ok(
      await this.cmsOpenService.channelTree(code as string, lang as string)
    );
  }

  @Get('/article', { summary: '文章列表' })
  async article() {
    const { code, lang, channelId, channelCode, page, size } =
      this.baseCtx.query;
    return this.ok(
      await this.cmsOpenService.articleList(code as string, {
        lang: lang as string,
        channelId: channelId ? Number(channelId) : undefined,
        channelCode: channelCode as string,
        page: page ? Number(page) : 1,
        size: size ? Number(size) : 10,
      })
    );
  }

  @Get('/article/detail', { summary: '文章详情' })
  async detail() {
    const { code, lang, id, slug } = this.baseCtx.query;
    return this.ok(
      await this.cmsOpenService.articleDetail(code as string, {
        lang: lang as string,
        id: id ? Number(id) : undefined,
        slug: slug as string,
      })
    );
  }

  @Get('/security', { summary: 'CMS 对外防刷统计' })
  async security() {
    return this.ok(await this.cmsOpenService.securityStats());
  }
}
