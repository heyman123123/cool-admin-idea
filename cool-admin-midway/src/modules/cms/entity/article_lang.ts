import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 文章翻译（含正文/SEO/扩展值）
 * 同一站点 + 语言下 slug 必须唯一，避免详情路由随机命中。
 */
@Entity('cms_article_lang')
@Index(['articleId', 'lang'], { unique: true })
@Index(['siteId', 'lang', 'slug'], { unique: true })
export class CmsArticleLangEntity extends BaseEntity {
  @Index()
  @Column({ comment: '文章ID' })
  articleId: number;

  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '语言', length: 20 })
  lang: string;

  @Column({ comment: '标题', nullable: true })
  title: string;

  @Column({ comment: '副标题', nullable: true })
  subtitle: string;

  @Column({ comment: 'URL别名', nullable: true })
  slug: string;

  @Column({ comment: '摘要', type: 'text', nullable: true })
  summary: string;

  @Column({ comment: '正文', type: 'longtext', nullable: true })
  content: string;

  @Column({
    comment: '正文格式',
    length: 20,
    default: 'HTML',
    dict: ['HTML', 'JSON'],
  })
  contentFormat: string;

  @Column({
    comment: '扩展字段值',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  extra: any;

  @Column({
    comment: '标签',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  tags: string[];

  @Column({
    comment: 'SEO',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  seo: any;
}
