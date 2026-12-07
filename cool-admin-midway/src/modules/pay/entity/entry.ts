import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 记账分录（不可变，只增不改）
 * direction：1借 2贷
 */
@Entity('pay_entry')
@Index('idx_entry_voucher', ['voucherId'])
export class PayEntryEntity extends BaseEntity {
  @Column({ comment: '凭证ID', type: 'int' })
  voucherId: number;

  @Column({ comment: '账户ID', type: 'int' })
  accountId: number;

  @Column({ comment: '方向 1借 2贷', type: 'tinyint' })
  direction: number;

  @Column({
    comment: '金额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  amount: string;

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({
    comment: '记账后账户余额',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  balanceAfter: string;
}
