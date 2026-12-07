import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';
import { payBigintTransformer } from './_transformer';

/**
 * KYC 分级限额
 */
@Entity('pay_risk_rule')
@Index('uk_risk_rule_kyc', ['kycLevel', 'currency'], { unique: true })
export class PayRiskRuleEntity extends BaseEntity {
  @Column({ comment: 'KYC等级', type: 'int' })
  kycLevel: number;

  @Column({ comment: '币种', length: 16 })
  currency: string;

  @Column({
    comment: '单笔限额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  singleLimit: string;

  @Column({
    comment: '日累计限额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  dailyLimit: string;

  @Column({
    comment: '月累计限额（最小单位）',
    type: 'bigint',
    transformer: payBigintTransformer,
    default: 0,
  })
  monthLimit: string;

  @Column({
    comment: '状态 1启用 0停用',
    type: 'tinyint',
    dict: ['停用', '启用'],
    default: 1,
  })
  status: number;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
