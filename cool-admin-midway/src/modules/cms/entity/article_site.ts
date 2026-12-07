import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 文章多站分发（快照 + 站点级覆盖）
 */
@Entity('cms_article_site')
@Index(['articleId', 'siteId'], { unique: true })
@Index(['siteId', 'status'])
export class CmsArticleSiteEntity extends BaseEntity {
  @Index()
  @Column({ comment: '文章ID' })
  articleId: number;

  @Index()
  @Column({ comment: '目标站点ID' })
  siteId: number;

  @Column({ comment: '目标栏目ID', nullable: true })
  channelId: number;

  @Column({
    comment: '站点级SEO覆盖',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  seo: any;

  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 2,
    dict: [
      '草稿',
      '待审核',
      '已发布',
      '已下线',
      '已驳回',
      '定时待发布',
      '定时待下线',
    ],
  })
  status: number;

  @Column({ comment: '分发发布时间', type: 'datetime', nullable: true })
  publishedAt: Date;
}
