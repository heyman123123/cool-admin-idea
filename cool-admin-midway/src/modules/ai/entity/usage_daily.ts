import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 用量日汇总（P2 可选，报表加速）
 */
@Entity('ai_usage_daily')
@Index(['date', 'teamId', 'memberId', 'modelName', 'channelId'], {
  unique: true,
})
export class AiUsageDailyEntity extends BaseEntity {
  @Column({ comment: '日期 YYYY-MM-DD', length: 10 })
  date: string;

  @Column({ comment: '团队', type: 'int', nullable: true })
  teamId: number;

  @Column({ comment: '成员', type: 'int', nullable: true })
  memberId: number;

  @Column({ comment: '平台模型名', length: 100, nullable: true })
  modelName: string;

  @Column({ comment: '渠道', type: 'int', nullable: true })
  channelId: number;

  @Column({ comment: '请求次数', type: 'int', default: 0 })
  requests: number;

  @Column({ comment: '输入 token', type: 'int', default: 0 })
  promptTokens: number;

  @Column({ comment: '输出 token', type: 'int', default: 0 })
  completionTokens: number;

  @Column({ comment: '合计 token', type: 'int', default: 0 })
  totalTokens: number;

  @Column({ comment: '耗时合计(ms)，除以请求次数得到平均耗时', type: 'int', default: 0 })
  durationMs: number;
}
