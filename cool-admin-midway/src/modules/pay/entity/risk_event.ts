import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 风险事件
 * action：1拦截 2复核 3放行
 */
@Entity('pay_risk_event')
@Index('idx_risk_event_order', ['orderNo'])
export class PayRiskEventEntity extends BaseEntity {
  @Column({ comment: '订单号', length: 64, nullable: true })
  orderNo: string;

  @Column({ comment: '商户ID', length: 64, nullable: true })
  merchantId: string;

  @Column({ comment: '命中规则ID', type: 'int', nullable: true })
  ruleId: number;

  @Column({ comment: '命中类型', length: 32, nullable: true })
  hitType: string;

  @Column({
    comment: '处置 1拦截 2复核 3放行',
    type: 'tinyint',
    dict: ['拦截', '复核', '放行'],
    default: 3,
  })
  action: number;

  @Column({ comment: '详情', type: 'text', nullable: true })
  detail: string;

  @Column({ comment: '状态 1待处理 0已处理', type: 'tinyint', default: 1 })
  status: number;
}
