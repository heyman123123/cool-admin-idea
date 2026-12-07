import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 平台对外 Key（只存 hash + 前缀）
 */
@Entity('ai_apikey')
export class AiApiKeyEntity extends BaseEntity {
  @Index()
  @Column({ comment: '归属团队', type: 'int' })
  teamId: number;

  @Index()
  @Column({
    comment: '归属成员（可空=团队级 Key）',
    type: 'int',
    nullable: true,
  })
  memberId: number;

  @Column({ comment: 'Key 名称/用途', length: 100 })
  name: string;

  @Index({ unique: true })
  @Column({ comment: 'sha256 摘要（只存 hash）', type: 'char', length: 64 })
  keyHash: string;

  @Column({ comment: '明文前缀（展示用）', length: 16 })
  keyPrefix: string;

  @Column({
    comment: '允许模型 JSON 数组（null=全部）',
    type: 'text',
    nullable: true,
  })
  allowedModels: string;

  @Column({ comment: '每分钟请求上限', type: 'int', default: 60 })
  rpm: number;

  @Column({ comment: '每天请求上限（0=不限）', type: 'int', default: 0 })
  rpd: number;

  @Column({
    comment: 'token 总配额（null=不限）',
    type: 'bigint',
    nullable: true,
  })
  tokenQuota: number;

  @Column({ comment: '已用 token（累加）', type: 'bigint', default: 0 })
  usedTokens: number;

  @Column({
    comment: 'IP 白名单逗号分隔（空=不限）',
    length: 255,
    nullable: true,
  })
  ipWhitelist: string;

  @Column({ comment: '到期时间', length: 20, nullable: true })
  expiresAt: string;

  @Column({
    comment: '状态',
    type: 'tinyint',
    dict: ['停用', '正常', '已过期'],
    default: 1,
  })
  status: number;

  @Column({ comment: '最近使用时间', length: 20, nullable: true })
  lastUsedTime: string;
}
