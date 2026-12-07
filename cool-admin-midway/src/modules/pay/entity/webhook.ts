import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * 渠道回调日志（去重）
 * signStatus：1验签通过 0验签失败
 * processStatus：1待处理 2处理中 3成功 4失败
 */
@Entity('pay_webhook')
@Index('uk_webhook_dedupe', ['dedupeKey'], { unique: true })
export class PayWebhookEntity extends BaseEntity {
  @Column({ comment: '渠道代码', length: 32 })
  channelCode: string;

  @Column({ comment: '去重键', length: 160 })
  dedupeKey: string;

  @Column({ comment: '平台订单号', length: 64, nullable: true })
  orderNo: string;

  @Column({ comment: '原始请求体', type: 'text', nullable: true })
  rawBody: string;

  @Column({ comment: '验签状态 1通过 0失败', type: 'tinyint', default: 0 })
  signStatus: number;

  @Column({
    comment: '处理状态 1待处理 2处理中 3成功 4失败',
    type: 'tinyint',
    default: 1,
  })
  processStatus: number;

  @Column({ comment: '错误信息', type: 'varchar', length: 512, nullable: true })
  errorMsg: string;

  @Column({ comment: '处理时间', type: 'varchar', length: 32, nullable: true })
  processTime: string;
}
