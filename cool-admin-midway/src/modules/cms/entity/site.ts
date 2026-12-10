import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 站点
 */
@Entity('cms_site')
export class CmsSiteEntity extends BaseEntity {
  @Column({ comment: '站点名称', length: 100 })
  name: string;

  @Index({ unique: true })
  @Column({ comment: '站点标识', length: 100 })
  code: string;

  @Column({ comment: '绑定域名', nullable: true })
  domain: string;

  @Column({ comment: 'Logo', nullable: true })
  logo: string;

  @Column({ comment: '默认语言', length: 20, default: 'zh-cn' })
  defaultLang: string;

  // 注意：不要用 type:'json'。MySQL 下 synchronize 每次启动都会重建该列，
  // 导致已配置的启用语言被清空；用 text + transformerJson 存 JSON 字符串。
  @Column({
    comment: '启用语言',
    type: 'text',
    transformer: transformerJson,
    nullable: true,
  })
  langs: string[];

  @Column({ comment: '主题模板', nullable: true })
  theme: string;

  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 1,
    dict: ['禁用', '启用'],
  })
  status: number;

  @Column({
    comment: '站点级SEO默认',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  seo: any;

  @Column({ comment: '排序', default: 1 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
