import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 记账凭证头（不可变，只增不改）
 */
@Entity('pay_voucher')
@Index('uk_voucher_no', ['voucherNo'], { unique: true })
export class PayVoucherEntity extends BaseEntity {
  @Column({ comment: '凭证号', length: 64 })
  voucherNo: string;

  @Column({
    comment:
      '业务类型 deposit/withdraw/refund/split/settlement/recon_adjust/transfer',
    length: 32,
  })
  bizType: string;

  @Column({ comment: '业务单号', length: 64 })
  bizNo: string;

  @Column({ comment: '请求号', length: 64, nullable: true })
  requestNo: string;

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({ comment: '状态 1成功', type: 'tinyint', default: 1 })
  status: number;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
