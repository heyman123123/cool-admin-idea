import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 开放 API Key（只存 hash，不存明文）
 */
@Entity('pay_api_key')
@Index('uk_api_key_prefix', ['keyPrefix'], { unique: true })
export class PayApiKeyEntity extends BaseEntity {
  @Column({ comment: '商户ID', length: 64 })
  merchantId: string;

  @Column({ comment: 'Key 前缀（可展示）', length: 32 })
  keyPrefix: string;

  @Column({ comment: 'Key 的 sha256', length: 128 })
  keyHash: string;

  @Column({ comment: 'Secret 的 sha256', length: 128 })
  secretHash: string;

  @Column({
    comment: '状态 1启用 0禁用',
    type: 'tinyint',
    dict: ['禁用', '启用'],
    default: 1,
  })
  status: number;

  @Column({ comment: '权限（逗号分隔）', length: 255, nullable: true })
  perms: string;

  @Column({ comment: '过期时间', type: 'varchar', length: 32, nullable: true })
  expireAt: string;
}
