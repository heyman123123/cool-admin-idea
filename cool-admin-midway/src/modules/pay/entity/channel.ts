import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 支付渠道配置
 */
@Entity('pay_channel')
@Index('uk_channel_code', ['code'], { unique: true })
export class PayChannelEntity extends BaseEntity {
  @Column({ comment: '渠道代码 如 creem', length: 32 })
  code: string;

  @Column({ comment: '渠道名称', length: 64 })
  name: string;

  @Column({ comment: '渠道类型 1托管收单 2钱包', type: 'tinyint', default: 1 })
  type: number;

  @Column({ comment: '状态 1启用 0停用', type: 'tinyint', default: 1 })
  status: number;

  @Column({ comment: '优先级 数值越小越优先', type: 'int', default: 0 })
  priority: number;

  @Column({
    comment: '扩展配置 JSON（baseUrl/merchantId/feeConfig/revenueSplit）',
    type: 'text',
    nullable: true,
  })
  extraConfig: string;

  @Column({
    comment: '密钥配置（AES-256-GCM 密文，含 apiKey/webhookSecret）',
    type: 'text',
    nullable: true,
  })
  secretConfig: string;

  @Column({ comment: '备注', type: 'varchar', length: 255, nullable: true })
  remark: string;
}
