import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 对账批次
 * status：1拉单中 2已匹配 3有差异 4已完成
 */
@Entity('pay_recon_batch')
@Index('uk_recon_batch_no', ['batchNo'], { unique: true })
export class PayReconBatchEntity extends BaseEntity {
  @Column({ comment: '批次号', length: 64 })
  batchNo: string;

  @Column({ comment: '渠道代码', length: 32 })
  channelCode: string;

  @Column({ comment: '账单日期 yyyy-MM-dd', length: 16 })
  billDate: string;

  @Column({ comment: '总笔数', type: 'int', default: 0 })
  totalCount: number;

  @Column({ comment: '匹配笔数', type: 'int', default: 0 })
  matchedCount: number;

  @Column({ comment: '差异笔数', type: 'int', default: 0 })
  diffCount: number;

  @Column({ comment: '匹配率（万分比 bp）', type: 'int', default: 0 })
  matchRate: number;

  @Column({
    comment: '状态 1拉单中 2已匹配 3有差异 4已完成',
    type: 'tinyint',
    dict: ['拉单中', '已匹配', '有差异', '已完成'],
    default: 1,
  })
  status: number;
}
