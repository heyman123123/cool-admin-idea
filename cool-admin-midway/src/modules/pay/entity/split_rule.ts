import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 分账规则头
 * scopeType：1商户 2门店 3商品
 */
@Entity('pay_split_rule')
@Index('uk_split_rule_no', ['ruleNo'], { unique: true })
export class PaySplitRuleEntity extends BaseEntity {
  @Column({ comment: '规则号', length: 64 })
  ruleNo: string;

  @Column({ comment: '规则名称', length: 64 })
  name: string;

  @Column({
    comment: '作用域类型 1商户 2门店 3商品',
    type: 'tinyint',
    dict: ['商户', '门店', '商品'],
    default: 1,
  })
  scopeType: number;

  @Column({ comment: '作用域ID', length: 64, nullable: true })
  scopeId: string;

  @Column({
    comment: '状态 1启用 0停用',
    type: 'tinyint',
    dict: ['停用', '启用'],
    default: 1,
  })
  status: number;

  @Column({ comment: '优先级', type: 'int', default: 0 })
  priority: number;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
