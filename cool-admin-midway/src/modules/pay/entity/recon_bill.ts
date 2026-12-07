import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 渠道账单原文
 */
@Entity('pay_recon_bill')
@Index('idx_recon_bill_batch', ['batchId'])
@Index('idx_recon_bill_channel_no', ['channelOrderNo'])
export class PayReconBillEntity extends BaseEntity {
  @Column({ comment: '批次ID', type: 'int' })
  batchId: number;

  @Column({ comment: '渠道订单号', length: 128 })
  channelOrderNo: string;

  @Column({ comment: '平台订单号', length: 64, nullable: true })
  orderNo: string;

  @Column({ comment: '类型', length: 32, nullable: true })
  type: string;

  @Column({
    comment: '金额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  amount: string;

  @Column({
    comment: '手续费（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  fee: string;

  @Column({ comment: '币种', length: 16, nullable: true })
  currency: string;

  @Column({ comment: '交易时间', type: 'varchar', length: 32, nullable: true })
  tradeTime: string;

  @Column({ comment: '渠道原文', type: 'text', nullable: true })
  raw: string;
}
