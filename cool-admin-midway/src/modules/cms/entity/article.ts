import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 文章（主表，只存结构与状态）
 */
@Entity('cms_article')
@Index(['siteId', 'channelId', 'status'])
@Index(['siteId', 'status', 'publishedAt'])
@Index(['siteId', 'status', 'scheduledPublishAt'])
export class CmsArticleEntity extends BaseEntity {
  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '栏目ID' })
  channelId: number;

  @Column({ comment: '内容模型ID', nullable: true })
  modelId: number;

  @Column({ comment: '封面图', nullable: true })
  cover: string;

  @Column({ comment: '作者', nullable: true })
  author: string;

  @Column({ comment: '来源', nullable: true })
  source: string;

  @Column({ comment: '来源地址', nullable: true })
  sourceUrl: string;

  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 0,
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

  @Column({
    comment: '是否置顶',
    type: 'tinyint',
    default: 0,
    dict: ['否', '是'],
  })
  isTop: number;

  @Column({
    comment: '是否推荐',
    type: 'tinyint',
    default: 0,
    dict: ['否', '是'],
  })
  isRecommend: number;

  @Column({ comment: '定时发布时间', type: 'datetime', nullable: true })
  scheduledPublishAt: Date;

  @Column({ comment: '发布时间', type: 'datetime', nullable: true })
  publishedAt: Date;

  @Column({ comment: '定时下线时间', type: 'datetime', nullable: true })
  scheduledOfflineAt: Date;

  @Column({ comment: '下线时间', type: 'datetime', nullable: true })
  offlineAt: Date;

  @Column({ comment: '浏览量', default: 0 })
  viewCount: number;

  @Column({ comment: '审核备注', nullable: true })
  reviewRemark: string;

  @Column({ comment: '排序', default: 1 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
