import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 路由策略（按 modelName 一条）
 */
@Entity('ai_route')
export class AiRouteEntity extends BaseEntity {
  @Index()
  @Column({ comment: '关联 ai_model.name', length: 100 })
  modelName: string;

  @Column({
    comment: '选路策略',
    type: 'varchar',
    length: 20,
    dict: ['priority', 'weighted', 'fastest', 'random'],
    default: 0,
  })
  strategy: string;

  @Column({ comment: '失败最多换渠道次数', type: 'int', default: 1 })
  maxRetry: number;

  @Column({
    comment: '故障转移开关',
    type: 'tinyint',
    dict: ['关', '开'],
    default: 1,
  })
  failover: number;

  @Column({ comment: '总超时 ms', type: 'int', default: 60000 })
  timeout: number;

  @Column({ comment: '渠道池 JSON', type: 'text', nullable: true })
  channels: string;

  @Column({
    comment: '状态',
    type: 'tinyint',
    dict: ['停用', '启用'],
    default: 1,
  })
  status: number;

  @Column({ comment: '排序号（越小越靠前）', type: 'int', default: 0 })
  orderNum: number;
}
