import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 渠道（一把厂商 Key 的一次接入）
 */
@Entity('ai_channel')
export class AiChannelEntity extends BaseEntity {
  // 所属厂商：去厂商管理后该列停用，保留列（兼容历史数据）但改为 nullable，
  // 新增渠道不再由表单写入；如需占位可由 service 写 0，不影响旧数据。
  @Index()
  @Column({
    comment: '所属厂商（已停用，保留兼容）',
    type: 'int',
    nullable: true,
  })
  providerId: number;

  @Column({ comment: '渠道名', length: 100 })
  name: string;

  @Column({ comment: '上游 BaseURL', length: 255 })
  baseUrl: string;

  @Column({ comment: '加密后的厂商 Key（AES-256-GCM）', type: 'text' })
  apiKeyCipher: string;

  @Column({ comment: 'Key 脱敏前缀', length: 16, nullable: true })
  apiKeyPrefix: string;

  @Column({ comment: '上游真实模型名 JSON 数组', type: 'text', nullable: true })
  models: string;

  @Column({ comment: '权重', type: 'int', default: 1 })
  weight: number;

  @Column({ comment: '优先级（越大越先）', type: 'int', default: 0 })
  priority: number;

  @Column({ comment: '超时 ms', type: 'int', default: 60000 })
  timeout: number;

  @Column({ comment: '每分钟 token 上限', type: 'int', nullable: true })
  tpm: number;

  @Column({ comment: '并发上限', type: 'int', nullable: true })
  concurrency: number;

  @Column({
    comment: '状态',
    type: 'tinyint',
    dict: ['停用', '正常', '异常', '熔断中'],
    default: 1,
  })
  status: number;

  @Column({ comment: '连续失败次数', type: 'int', default: 0 })
  failCount: number;

  @Column({ comment: '最近检测时间', length: 20, nullable: true })
  lastCheckTime: string;

  @Column({ comment: '最近检测结果', length: 255, nullable: true })
  lastCheckResult: string;

  @Column({
    comment: '上游剩余额度摘要（Magpie quotas 等）',
    length: 255,
    nullable: true,
  })
  quotaSummary: string;

  @Column({
    comment: '上游额度快照 JSON（usage + quotas）',
    type: 'text',
    nullable: true,
  })
  quotaSnapshot: string;

  @Column({ comment: '上游额度同步时间', length: 20, nullable: true })
  quotaSyncTime: string;

  @Column({ comment: '额外配置 JSON', type: 'text', nullable: true })
  extraConfig: string;
}
