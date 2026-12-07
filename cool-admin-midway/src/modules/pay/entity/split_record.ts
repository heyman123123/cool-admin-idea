import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 分账结果
 * settleStatus：1待结算 2已结算
 */
@Entity('pay_split_record')
@Index('idx_split_record_order', ['orderId'])
@Index('idx_split_record_receiver', ['receiverId'])
export class PaySplitRecordEntity extends BaseEntity {
  @Column({ comment: '订单ID', type: 'int' })
  orderId: number;

  @Column({ comment: '订单号', length: 64 })
  orderNo: string;

  @Column({ comment: '规则ID', type: 'int', nullable: true })
  ruleId: number;

  @Column({ comment: '收款方ID', length: 64 })
  receiverId: string;

  @Column({
    comment: '分账金额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  amount: string;

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({
    comment: '结算状态 1待结算 2已结算',
    type: 'tinyint',
    dict: ['待结算', '已结算'],
    default: 1,
  })
  settleStatus: number;

  @Column({ comment: '结算单ID', type: 'int', nullable: true })
  settlementId: number;
}
