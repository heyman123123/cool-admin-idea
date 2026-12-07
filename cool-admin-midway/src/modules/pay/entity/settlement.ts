import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 结算单头
 * status：1待结算 2结算中 3已结算
 */
@Entity('pay_settlement')
@Index('uk_settlement_no', ['settlementNo'], { unique: true })
@Index('idx_settlement_receiver', ['receiverId'])
export class PaySettlementEntity extends BaseEntity {
  @Column({ comment: '结算单号', length: 64 })
  settlementNo: string;

  @Column({ comment: '收款方ID', length: 64 })
  receiverId: string;

  @Column({ comment: '收款方名称', length: 128, nullable: true })
  receiverName: string;

  @Column({ comment: '账期开始', type: 'varchar', length: 32 })
  periodStart: string;

  @Column({ comment: '账期结束', type: 'varchar', length: 32 })
  periodEnd: string;

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({
    comment: '应收（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  receivable: string;

  @Column({
    comment: '已结算（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  settled: string;

  @Column({
    comment: '待结算（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  pending: string;

  @Column({
    comment: '手续费（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  fee: string;

  @Column({
    comment: '状态 1待结算 2结算中 3已结算',
    type: 'tinyint',
    dict: ['待结算', '结算中', '已结算'],
    default: 1,
  })
  status: number;
}
