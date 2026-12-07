import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

@Entity('saas_member_token')
@Index(['siteId', 'memberId'])
@Index(['jti'], { unique: true })
export class SaasMemberTokenEntity extends BaseEntity {
  @Column({ comment: '站点ID' }) siteId: number;
  @Column({ comment: '会员ID' }) memberId: number;
  @Column({ comment: '刷新令牌句柄', length: 100 }) jti: string;
  @Column({ comment: '过期时间', type: 'datetime' }) expiresAt: Date;
  @Column({ comment: '吊销时间', type: 'datetime', nullable: true })
  revokedAt: Date;
}
