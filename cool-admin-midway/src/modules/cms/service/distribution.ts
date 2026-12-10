import { Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CmsArticleSiteEntity } from '../entity/article_site';

/**
 * CMS 分发记录查询
 * 分发记录是"文章 → 站点"的落地凭据，后台需要能看到目标站点、目标栏目、
 * 分发状态与时间；单纯列出 cms_article_site 只有 id，运维没法用。
 */
@Provide()
export class CmsDistributionService extends BaseService {
  @InjectEntityModel(CmsArticleSiteEntity)
  articleSiteEntity: Repository<CmsArticleSiteEntity>;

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