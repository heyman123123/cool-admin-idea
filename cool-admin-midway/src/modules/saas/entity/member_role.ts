import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

@Entity('saas_member_role')
@Index(['siteId', 'memberId', 'roleId'], { unique: true })
export class SaasMemberRoleEntity extends BaseEntity {
  @Column({ comment: '站点ID' }) siteId: number;
  @Column({ comment: '会员ID' }) memberId: number;
  @Column({ comment: '角色ID' }) roleId: number;
}
