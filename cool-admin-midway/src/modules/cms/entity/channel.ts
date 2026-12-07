import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 栏目（语言无关结构，树形）
 */
@Entity('cms_channel')
@Index(['siteId', 'parentId'])
@Index(['siteId', 'code'], { unique: true })
export class CmsChannelEntity extends BaseEntity {
  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({ comment: '父栏目ID，0为顶级', default: 0 })
  parentId: number;

  @Column({ comment: '栏目编码', length: 100 })
  code: string;

  @Column({
    comment: '栏目类型',
    length: 20,
    default: 'list',
    dict: ['列表', '单页', '外链'],
  })
  type: string;

  @Column({ comment: '内容模型ID', nullable: true })
  modelId: number;

  @Column({ comment: '列表模板', nullable: true })
  listTemplate: string;

  @Column({ comment: '详情模板', nullable: true })
  detailTemplate: string;

  @Column({ comment: '外链地址', nullable: true })
  linkUrl: string;

  @Column({
    comment: '是否显示',
    type: 'tinyint',
    default: 1,
    dict: ['隐藏', '显示'],
  })
  isShow: number;

  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 1,
    dict: ['停用', '启用'],
  })
  status: number;

  @Column({ comment: '排序', default: 1 })
  orderNum: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
