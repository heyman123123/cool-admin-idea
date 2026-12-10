import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CmsArticleSiteEntity } from '../entity/article_site';
import { CmsArticleEntity } from '../entity/article';
import { CmsCacheService } from './cache';
import { CmsSiteService } from './site';
import { CMS_ARTICLE_STATUS } from './article';

/**
 * CMS 分发记录查询
 * 分发记录是"文章 → 站点"的落地凭据，后台需要能看到目标站点、目标栏目、
 * 分发状态与时间；单纯列出 cms_article_site 只有 id，运维没法用。
 */
@Provide()
export class CmsDistributionService extends BaseService {
  @InjectEntityModel(CmsArticleSiteEntity)
  articleSiteEntity: Repository<CmsArticleSiteEntity>;

  @InjectEntityModel(CmsArticleEntity)
  articleEntity: Repository<CmsArticleEntity>;

  @Inject()
  cacheService: CmsCacheService;

  @Inject()
  siteService: CmsSiteService;

  /**
   * 撤回分发：把目标站点的分发状态置为已下线，前台对该站立即 404。
   * 只动分发记录，不回滚源文章本身。
   */
  async withdraw(id: number, ctx: any): Promise<any> {
    const row = await this.mustGet(id);
    await this.siteService.assertSiteAccess(ctx, row.siteId);
    if (row.status === CMS_ARTICLE_STATUS.OFFLINE) {
      throw new CoolCommException('该分发已处于下线状态');
    }
    if (row.status !== CMS_ARTICLE_STATUS.PUBLISHED) {
      throw new CoolCommException(
        `当前分发状态（${row.status}）不支持下线，只有已发布的分发可以撤回`
      );
    }
    await this.articleSiteEntity.update(row.id, {
      status: CMS_ARTICLE_STATUS.OFFLINE,
    });
    await this.cacheService.bump(row.siteId);
    return { id: row.id, status: CMS_ARTICLE_STATUS.OFFLINE };
  }

  /**
   * 重试分发：源文章已发布时，把分发记录重新置为已发布并刷新发布时间（幂等）。
   * 源文章未发布则拒绝，避免出现"目标站已上线、源站还是草稿"的脏状态。
   */
  async retry(id: number, ctx: any): Promise<any> {
    const row = await this.mustGet(id);
    await this.siteService.assertSiteAccess(ctx, row.siteId);
    const article = await this.articleEntity.findOne({
      where: { id: row.articleId },
    });
    if (!article) {
      throw new CoolCommException('源文章不存在或已删除');
    }
    await this.siteService.assertSiteAccess(ctx, article.siteId);
    if (article.status !== CMS_ARTICLE_STATUS.PUBLISHED) {
      throw new CoolCommException(
        `源文章当前状态（${article.status}）不是已发布，不能重试分发`
      );
    }
    const publishedAt = article.publishedAt || new Date();
    await this.articleSiteEntity.update(row.id, {
      status: CMS_ARTICLE_STATUS.PUBLISHED,
      publishedAt,
    });
    await this.cacheService.bump(row.siteId);
    return {
      id: row.id,
      status: CMS_ARTICLE_STATUS.PUBLISHED,
      publishedAt,
    };
  }

  private async mustGet(id: number): Promise<CmsArticleSiteEntity> {
    const row = await this.articleSiteEntity.findOne({
      where: { id: Number(id) || 0 },
    });
    if (!row) {
      throw new CoolCommException('分发记录不存在');
    }
    return row;
  }

  async page(query: any, ctx: any) {
    const page = Math.max(1, Number(query.page) || 1);
    const size = Math.min(100, Math.max(1, Number(query.size) || 20));

    const qb = this.articleSiteEntity
      .createQueryBuilder('d')
      .leftJoin('cms_article', 'a', 'a.id = d.articleId')
      .leftJoin('cms_site', 'ts', 'ts.id = d.siteId')
      .leftJoin('cms_site', 'ss', 'ss.id = a.siteId')
      .leftJoin(
        'cms_article_lang',
        'l',
        'l.articleId = d.articleId AND l.lang = COALESCE(ss.defaultLang, :defaultLang)',
        { defaultLang: 'zh-cn' }
      )
      .select([
        'd.id AS id',
        'd.articleId AS articleId',
        'd.siteId AS siteId',
        'd.channelId AS channelId',
        'd.status AS status',
        'd.publishedAt AS publishedAt',
        'd.createTime AS createTime',
        'a.siteId AS sourceSiteId',
        'a.status AS articleStatus',
        'ts.name AS siteName',
        'ss.name AS sourceSiteName',
        'l.title AS title',
        'l.slug AS slug',
      ]);

    // 站点权限：非超管只能看自己站点范围内的分发记录
    const siteIds = ctx && ctx.cmsSiteIds;
    if (siteIds && siteIds !== 'ALL') {
      const list = Array.isArray(siteIds) && siteIds.length ? siteIds : [-1];
      qb.andWhere('d.siteId IN (:...scopeSiteIds)', { scopeSiteIds: list });
    }
    if (query.siteId) {
      qb.andWhere('d.siteId = :siteId', { siteId: Number(query.siteId) });
    }
    if (query.articleId) {
      qb.andWhere('d.articleId = :articleId', {
        articleId: Number(query.articleId),
      });
    }
    if (query.status !== undefined && query.status !== '') {
      qb.andWhere('d.status = :status', { status: Number(query.status) });
    }
    const keyword = String(query.keyword || '').trim();
    if (keyword) {
      qb.andWhere('(l.title LIKE :kw OR l.slug LIKE :kw)', {
        kw: `%${keyword}%`,
      });
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('d.id', 'DESC')
      .offset((page - 1) * size)
      .limit(size)
      .getRawMany();

    return {
      list: rows.map((row) => ({
        ...row,
        publishedAt: row.publishedAt || null,
        createTime: row.createTime || null,
      })),
      pagination: { page, size, total },
    };
  }
}