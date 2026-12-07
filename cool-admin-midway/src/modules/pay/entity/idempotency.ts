import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 三层幂等记录
 * layer：request（订单层）/ callback（回调层）/ ledger（记账层）
 * status：1处理中 2成功 3失败
 */
@Entity('pay_idempotency')
@Index('uk_idempotency_key', ['idemKey'], { unique: true })
export class PayIdempotencyEntity extends BaseEntity {
  @Column({ comment: '幂等键', length: 160 })
  idemKey: string;

  @Column({ comment: '层级 request/callback/ledger', length: 16 })
  layer: string;

  @Column({ comment: '业务类型', length: 32, nullable: true })
  bizType: string;

  @Column({ comment: '业务单号', length: 64, nullable: true })
  bizNo: string;

  @Column({ comment: '状态 1处理中 2成功 3失败', type: 'tinyint', default: 1 })
  status: number;

  @Column({ comment: '结果快照 json', type: 'text', nullable: true })
  result: string;

  @Column({ comment: '过期时间戳（毫秒）', type: 'bigint', default: 0 })
  expireAt: string;
}
