import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 审计留痕
 */
@Entity('pay_audit')
@Index('idx_audit_target', ['targetType', 'targetId'])
export class PayAuditEntity extends BaseEntity {
  @Column({ comment: '操作人ID', length: 64, nullable: true })
  operatorId: string;

  @Column({ comment: '操作人名称', length: 64, nullable: true })
  operatorName: string;

  @Column({ comment: '操作动作', length: 64 })
  action: string;

  @Column({ comment: '目标类型', length: 32, nullable: true })
  targetType: string;

  @Column({ comment: '目标ID', length: 64, nullable: true })
  targetId: string;

  @Column({ comment: '变更前（脱敏）', type: 'text', nullable: true })
  beforeData: string;

  @Column({ comment: '变更后（脱敏）', type: 'text', nullable: true })
  afterData: string;

  @Column({ comment: 'IP', length: 64, nullable: true })
  ip: string;

  @Column({ comment: '请求ID', length: 64, nullable: true })
  requestId: string;
}
