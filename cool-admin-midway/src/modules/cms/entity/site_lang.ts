import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 站点多语言信息
 * 站点名称/SEO 需要按语言区分，cms_site 上的 name/seo 作为默认语言兜底。
 */
@Entity('cms_site_lang')
@Index(['siteId', 'lang'], { unique: true })
export class CmsSiteLangEntity extends BaseEntity {
  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '语言', length: 20 })
  lang: string;

  @Column({ comment: '站点名称', nullable: true })
  name: string;

  @Column({ comment: 'SEO 标题', nullable: true })
  title: string;

  @Column({ comment: 'SEO 关键词', nullable: true })
  keywords: string;

  @Column({ comment: 'SEO 描述', type: 'text', nullable: true })
  description: string;
}