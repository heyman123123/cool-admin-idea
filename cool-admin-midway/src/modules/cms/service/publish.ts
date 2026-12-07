import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { CmsArticleEntity } from '../entity/article';
import { CmsArticleSiteEntity } from '../entity/article_site';
import { CMS_ARTICLE_STATUS } from './article';
import { CmsCacheService } from './cache';

/**
 * CMS 定时发布/下线服务
 * 条件 update 保证幂等，多实例并发安全（只有 status 仍匹配才会命中）。
 */
@Provide()
export class CmsPublishService extends BaseService {
  @InjectEntityModel(CmsArticleEntity)
  articleEntity: Repository<CmsArticleEntity>;

  @InjectEntityModel(CmsArticleSiteEntity)
  articleSiteEntity: Repository<CmsArticleSiteEntity>;

  @Inject()
  cacheService: CmsCacheService;

  /**
   * 处理到点的定时发布与定时下线
   */
  async processDue(): Promise<{ published: number; offlined: number }> {
    const now = new Date();
    let published = 0;
    let offlined = 0;

    // 到点发布
    const toPublish = await this.articleEntity.find({
      where: {
        status: CMS_ARTICLE_STATUS.SCHEDULED_PUBLISH,
        scheduledPublishAt: LessThanOrEqual(now),
      },
    });
    const touchedSites = new Set<number>();
    for (const article of toPublish) {
      const res = await this.articleEntity
        .createQueryBuilder()
        .update(CmsArticleEntity)
        .set({
          status: CMS_ARTICLE_STATUS.PUBLISHED,
          publishedAt: now,
          scheduledPublishAt: null,
        })
        .where('id = :id AND status = :status', {
          id: article.id,
          status: CMS_ARTICLE_STATUS.SCHEDULED_PUBLISH,
        })
        .execute();
      if (res.affected) {
        published += res.affected;
        touchedSites.add(Number(article.siteId));
      }
    }

    // 到点下线
    const toOffline = await this.articleEntity.find({
      where: {
        status: CMS_ARTICLE_STATUS.SCHEDULED_OFFLINE,
        scheduledOfflineAt: LessThanOrEqual(now),
      },
    });
    for (const article of toOffline) {
      const res = await this.articleEntity
        .createQueryBuilder()
        .update(CmsArticleEntity)
        .set({
          status: CMS_ARTICLE_STATUS.OFFLINE,
          offlineAt: now,
          scheduledOfflineAt: null,
        })
        .where('id = :id AND status = :status', {
          id: article.id,
          status: CMS_ARTICLE_STATUS.SCHEDULED_OFFLINE,
        })
        .execute();
      if (res.affected) {
        offlined += res.affected;
        touchedSites.add(Number(article.siteId));
      }
    }

    for (const siteId of touchedSites) {
      await this.cacheService.bump(siteId);
    }
    return { published, offlined };
  }
}
