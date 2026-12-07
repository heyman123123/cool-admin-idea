import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 分账规则明细（多收款方）
 * method：1比例（value 存万分比 bp） 2固定额（value 存最小单位）
 */
@Entity('pay_split_rule_item')
@Index('idx_split_rule_item_rule', ['ruleId'])
export class PaySplitRuleItemEntity extends BaseEntity {
  @Column({ comment: '规则ID', type: 'int' })
  ruleId: number;

  @Column({ comment: '收款方ID', length: 64 })
  receiverId: string;

  @Column({ comment: '收款方名称', length: 128, nullable: true })
  receiverName: string;

  @Column({
    comment: '方式 1比例 2固定额',
    type: 'tinyint',
    dict: ['比例', '固定额'],
    default: 1,
  })
  method: number;

  @Column({
    comment: '值 比例存万分比bp / 固定额存最小单位',
    type: 'int',
    default: 0,
  })
  value: number;

  @Column({ comment: '优先级 越大越优先（余数归属）', type: 'int', default: 0 })
  priority: number;
}
