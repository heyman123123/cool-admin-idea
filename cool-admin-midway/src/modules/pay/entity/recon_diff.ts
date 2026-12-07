import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 对账差错池
 * diffType：1内部有渠道无 2渠道有内部无 3金额不一致
 * handleStatus：1待处理 2已补单 3已冲正 4已挂账
 */
@Entity('pay_recon_diff')
@Index('idx_recon_diff_batch', ['batchId'])
export class PayReconDiffEntity extends BaseEntity {
  @Column({ comment: '批次ID', type: 'int' })
  batchId: number;

  @Column({
    comment: '差异类型 1内部有渠道无 2渠道有内部无 3金额不一致',
    type: 'tinyint',
    dict: ['内部有渠道无', '渠道有内部无', '金额不一致'],
    default: 1,
  })
  diffType: number;

  @Column({ comment: '平台订单号', length: 64, nullable: true })
  orderNo: string;

  @Column({ comment: '渠道订单号', length: 128, nullable: true })
  channelOrderNo: string;

  @Column({
    comment: '平台金额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  platformAmount: string;

  @Column({
    comment: '渠道金额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  channelAmount: string;

  @Column({
    comment: '差额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  diffAmount: string;

  @Column({
    comment: '处理状态 1待处理 2已补单 3已冲正 4已挂账',
    type: 'tinyint',
    dict: ['待处理', '已补单', '已冲正', '已挂账'],
    default: 1,
  })
  handleStatus: number;

  @Column({ comment: '处理方式', length: 32, nullable: true })
  handleType: string;

  @Column({ comment: '处理人ID', length: 64, nullable: true })
  handlerId: string;

  @Column({ comment: '处理时间', type: 'varchar', length: 32, nullable: true })
  handleTime: string;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
