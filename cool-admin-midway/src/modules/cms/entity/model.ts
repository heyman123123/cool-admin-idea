import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 内容模型
 */
@Entity('cms_model')
export class CmsModelEntity extends BaseEntity {
  @Column({ comment: '站点ID（空=全局）', nullable: true })
  siteId: number;

  @Column({ comment: '模型名称', length: 100 })
  name: string;

  @Index()
  @Column({ comment: '模型编码', length: 100 })
  code: string;

  @Column({ comment: '模型类型', length: 20, default: 'article' })
  type: string;

  @Column({
    comment: '扩展字段定义',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  fields: any[];

  @Column({
    comment: '是否系统内置',
    type: 'tinyint',
    default: 0,
    dict: ['否', '是'],
  })
  isSystem: number;

  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 1,
    dict: ['停用', '启用'],
  })
  status: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
