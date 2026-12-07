import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 统一交易订单
 * type：1充值 2提现 3退款 4转账
 * status：1待支付 2处理中 3成功 4失败 5已关闭
 */
@Entity('pay_order')
@Index('uk_order_no', ['orderNo'], { unique: true })
@Index('uk_order_request', ['requestNo'], { unique: true })
@Index('idx_order_channel_no', ['channelOrderNo'])
@Index('idx_order_merchant', ['merchantId'])
export class PayOrderEntity extends BaseEntity {
  @Column({ comment: '平台订单号', length: 64 })
  orderNo: string;

  @Column({ comment: '业务单号', length: 64, nullable: true })
  bizNo: string;

  @Column({ comment: '商户ID', length: 64, nullable: true })
  merchantId: string;

  @Column({
    comment: '类型 1充值 2提现 3退款 4转账',
    type: 'tinyint',
    dict: ['充值', '提现', '退款', '转账'],
    default: 1,
  })
  type: number;

  @Column({
    comment: '订单金额（最小单位）',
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

  @Column({ comment: '渠道代码', length: 32, nullable: true })
  channelCode: string;

  @Column({ comment: '渠道订单号', length: 128, nullable: true })
  channelOrderNo: string;

  @Column({
    comment: '状态 1待支付 2处理中 3成功 4失败 5已关闭',
    type: 'tinyint',
    dict: ['待支付', '处理中', '成功', '失败', '已关闭'],
    default: 1,
  })
  status: number;

  @Column({ comment: '请求号（幂等）', length: 64, nullable: true })
  requestNo: string;

  @Column({ comment: '支付链接', length: 512, nullable: true })
  payUrl: string;

  @Column({ comment: '支付时间', type: 'varchar', length: 32, nullable: true })
  paidAt: string;

  @Column({
    comment: '扩展信息（原始状态/渠道原文）',
    type: 'text',
    nullable: true,
  })
  extra: string;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
