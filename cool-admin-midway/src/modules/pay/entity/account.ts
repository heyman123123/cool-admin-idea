import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * 资金账户（借贷科目）
 * accountType：1用户可用 2用户冻结 3渠道在途 4费用收入 5分账应付 6结算待付 7平台自有
 * ownerType：1商户 2子商户门店 3平台
 */
@Entity('pay_account')
@Index('uk_account', ['accountType', 'ownerType', 'ownerId', 'currency'], {
  unique: true,
})
export class PayAccountEntity extends BaseEntity {
  @Column({ comment: '账户号', length: 64, nullable: true })
  accountNo: string;

  @Column({
    comment:
      '账户类型 1用户可用 2用户冻结 3渠道在途 4费用收入 5分账应付 6结算待付 7平台自有',
    type: 'tinyint',
  })
  accountType: number;

  @Column({
    comment: '归属类型 1商户 2子商户门店 3平台',
    type: 'tinyint',
    default: 3,
  })
  ownerType: number;

  @Column({ comment: '归属ID', length: 64, default: '0' })
  ownerId: string;

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({
    comment: '可用余额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  available: string;

  @Column({
    comment: '冻结余额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  frozen: string;

  @Column({
    comment: '总额=可用+冻结（最小单位，物化）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  balance: string;

  @Column({ comment: '乐观锁版本号', type: 'int', default: 0 })
  version: number;

  @Column({ comment: '状态 1正常 0停用', type: 'tinyint', default: 1 })
  status: number;
}
