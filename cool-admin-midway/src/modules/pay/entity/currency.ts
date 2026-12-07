import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 币种
 */
@Entity('pay_currency')
@Index('uk_currency_code', ['code'], { unique: true })
export class PayCurrencyEntity extends BaseEntity {
  @Column({ comment: '币种代码 如 USD', length: 16 })
  code: string;

  @Column({ comment: '币种名称', length: 64 })
  name: string;

  @Column({ comment: '小数位 如 USD=2', type: 'int', default: 2 })
  decimals: number;

  @Column({ comment: '状态 1启用 0停用', type: 'tinyint', default: 1 })
  status: number;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
