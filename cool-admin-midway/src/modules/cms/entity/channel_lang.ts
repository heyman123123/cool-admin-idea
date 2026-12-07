import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 栏目翻译
 */
@Entity('cms_channel_lang')
@Index(['channelId', 'lang'], { unique: true })
@Index(['siteId', 'lang', 'path'])
export class CmsChannelLangEntity extends BaseEntity {
  @Index()
  @Column({ comment: '栏目ID' })
  channelId: number;

  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '语言', length: 20 })
  lang: string;

  @Column({ comment: '栏目名称', nullable: true })
  name: string;

  @Column({ comment: '访问路径', nullable: true })
  path: string;

  @Column({
    comment: 'SEO',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  seo: any;
}
