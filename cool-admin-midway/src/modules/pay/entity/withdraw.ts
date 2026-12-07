import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 提现申请/审核
 * reviewStatus：1待审核 2已通过 3已驳回
 * status：2处理中 3成功 4失败 5已关闭
 */
@Entity('pay_withdraw')
@Index('idx_withdraw_order', ['orderId'])
@Index('idx_withdraw_merchant', ['merchantId'])
export class PayWithdrawEntity extends BaseEntity {
  @Column({ comment: '订单ID', type: 'int' })
  orderId: number;

  @Column({ comment: '商户ID', length: 64 })
  merchantId: string;

  @Column({ comment: 'KYC等级', type: 'int', default: 0 })
  kycLevel: number;

  @Column({ comment: '风险命中 0无 1有', type: 'tinyint', default: 0 })
  riskHit: number;

  @Column({
    comment: '审核状态 1待审核 2已通过 3已驳回',
    type: 'tinyint',
    dict: ['待审核', '已通过', '已驳回'],
    default: 1,
  })
  reviewStatus: number;

  @Column({ comment: '审核人ID', length: 64, nullable: true })
  reviewerId: string;

  @Column({ comment: '审核时间', type: 'varchar', length: 32, nullable: true })
  reviewTime: string;

  @Column({ comment: '冻结凭证ID', type: 'int', nullable: true })
  freezeVoucherId: number;

  @Column({
    comment: '提现出款金额（最小单位）',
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

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({ comment: '渠道订单号', length: 128, nullable: true })
  channelOrderNo: string;

  @Column({ comment: '结算凭证ID', type: 'int', nullable: true })
  settleVoucherId: number;

  @Column({
    comment: '状态 2处理中 3成功 4失败 5已关闭',
    type: 'tinyint',
    default: 2,
  })
  status: number;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
