import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 文章版本快照（每次状态流转一条）
 */
@Entity('cms_article_version')
export class CmsArticleVersionEntity extends BaseEntity {
  @Index()
  @Column({ comment: '文章ID' })
  articleId: number;

  @Column({ comment: '版本号', default: 1 })
  version: number;

  @Column({
    comment: '快照',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  snapshot: any;

  @Column({ comment: '动作', length: 40 })
  action: string;

  @Column({ comment: '操作人ID', nullable: true })
  operatorId: number;

  @Column({ comment: '备注', nullable: true })
  remark: string;
}
