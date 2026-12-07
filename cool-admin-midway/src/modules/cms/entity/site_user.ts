import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * CMS 站点用户授权（数据权限落点）
 */
@Entity('cms_site_user')
@Index(['userId', 'siteId'])
export class CmsSiteUserEntity extends BaseEntity {
  @Index()
  @Column({ comment: '用户ID' })
  userId: number;

  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;

  @Column({
    comment: '角色',
    length: 20,
    default: 'editor',
    dict: ['编辑', '审核', '管理员'],
  })
  role: string;
}
