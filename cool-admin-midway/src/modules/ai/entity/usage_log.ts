import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 调用明细（requestId 幂等；cost 为按模型单价结算的成本）
 */
@Entity('ai_usage_log')
export class AiUsageLogEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ comment: '贯穿全链路，幂等键', length: 64 })
  requestId: string;

  @Index()
  @Column({ comment: '团队', type: 'int', nullable: true })
  teamId: number;

  @Column({ comment: '成员', type: 'int', nullable: true })
  memberId: number;

  @Index()
  @Column({ comment: '平台 Key', type: 'int', nullable: true })
  apiKeyId: number;

  @Column({ comment: '渠道', type: 'int', nullable: true })
  channelId: number;

  @Index()
  @Column({ comment: '平台模型名', length: 100, nullable: true })
  modelName: string;

  @Column({ comment: '输入 token', type: 'int', default: 0 })
  promptTokens: number;

  @Column({ comment: '输出 token', type: 'int', default: 0 })
  completionTokens: number;

  @Column({ comment: '合计 token', type: 'int', default: 0 })
  totalTokens: number;

  @Column({
    comment: '本次成本（USD）',
    type: 'decimal',
    precision: 16,
    scale: 6,
    default: 0,
  })
  cost: string;

  @Column({ comment: '多模态口径 JSON', type: 'text', nullable: true })
  extraUsage: string;

  @Column({ comment: '总耗时 ms', type: 'int', default: 0 })
  duration: number;

  @Column({ comment: '首字节耗时 ms（流式）', type: 'int', nullable: true })
  firstTokenMs: number;

  @Column({ comment: '是否流式', type: 'tinyint', default: 0 })
  isStream: number;

  @Column({ comment: '返回 HTTP 状态', type: 'int', nullable: true })
  httpStatus: number;

  @Column({
    comment: '状态',
    type: 'tinyint',
    dict: ['失败', '成功'],
    default: 1,
  })
  status: number;

  @Column({ comment: '错误码', length: 40, nullable: true })
  errorCode: string;

  @Column({
    comment: '错误摘要（脱敏，不存原文）',
    length: 500,
    nullable: true,
  })
  errorMsg: string;

  @Column({ comment: '客户端 IP', length: 64, nullable: true })
  clientIp: string;

  @Column({
    comment: '是否测试调用（渠道探活 / 带 X-AI-Test 的网关请求）',
    type: 'tinyint',
    dict: ['否', '是'],
    default: 0,
  })
  isTest: number;
}
