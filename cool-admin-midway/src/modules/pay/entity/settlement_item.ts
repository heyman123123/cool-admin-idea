import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 结算明细
 */
@Entity('pay_settlement_item')
@Index('idx_settlement_item_head', ['settlementId'])
export class PaySettlementItemEntity extends BaseEntity {
  @Column({ comment: '结算单ID', type: 'int' })
  settlementId: number;

  @Column({ comment: '分账记录ID', type: 'int' })
  splitRecordId: number;

  @Column({
    comment: '金额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  amount: string;
}
