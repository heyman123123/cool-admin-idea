import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

@Entity('saas_role')
@Index(['siteId', 'code'], { unique: true })
export class SaasRoleEntity extends BaseEntity {
  @Column({ comment: '站点ID' }) siteId: number;
  @Column({ comment: '角色编码', length: 80 }) code: string;
  @Column({ comment: '角色名称', length: 100 }) name: string;
  @Column({ comment: '角色权限', type: 'json', nullable: true })
  permissions: string[];
  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 1,
    dict: ['禁用', '启用'],
  })
  status: number;
}
