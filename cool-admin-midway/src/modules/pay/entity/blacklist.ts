import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 黑名单/AML
 * listType：1KYC 2AML 3自定义
 * matchType：1商户 2收款方 3证件
 */
@Entity('pay_blacklist')
@Index('idx_blacklist_value', ['matchValue'])
export class PayBlacklistEntity extends BaseEntity {
  @Column({
    comment: '名单类型 1KYC 2AML 3自定义',
    type: 'tinyint',
    dict: ['KYC', 'AML', '自定义'],
    default: 3,
  })
  listType: number;

  @Column({
    comment: '匹配类型 1商户 2收款方 3证件',
    type: 'tinyint',
    dict: ['商户', '收款方', '证件'],
    default: 1,
  })
  matchType: number;

  @Column({ comment: '匹配值', length: 128 })
  matchValue: string;

  @Column({ comment: '来源', length: 128, nullable: true })
  source: string;

  @Column({
    comment: '状态 1生效 0失效',
    type: 'tinyint',
    dict: ['失效', '生效'],
    default: 1,
  })
  status: number;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
