import { Inject, Provide } from '@midwayjs/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { Context } from '@midwayjs/koa';
import { PayAuditEntity } from '../entity/audit';
import { CryptoUtil } from './crypto';

export interface AuditInput {
  action: string;
  targetType?: string;
  targetId?: string | number;
  before?: any;
  after?: any;
  operatorId?: string | number;
  operatorName?: string;
  requestId?: string;
}

/**
 * 审计留痕：关键操作（审核/冲正/调账/密钥变更）写 pay_audit，before/after 脱敏。
 */
@Provide()
export class PayAuditService {
  @InjectEntityModel(PayAuditEntity)
  auditRepo: Repository<PayAuditEntity>;

  @Inject()
  ctx: Context;

  /** 敏感字段脱敏后再序列化 */
  private redact(data: any): string {
    if (data === null || data === undefined) return null;
    const clone = JSON.parse(JSON.stringify(data));
    const sensitive = [
      'secretConfig',
      'secret',
      'apiKey',
      'webhookSecret',
      'password',
      'idCard',
      'bankAccount',
      'cvv',
      'pan',
    ];
    for (const key of Object.keys(clone)) {
      if (sensitive.includes(key) && clone[key]) {
        clone[key] = CryptoUtil.mask(String(clone[key]));
      }
    }
    return JSON.stringify(clone);
  }

  async record(input: AuditInput): Promise<void> {
    const ctx = this.ctx;
    await this.auditRepo.insert({
      operatorId: String(input.operatorId ?? (ctx as any)?.admin?.userId ?? ''),
      operatorName: input.operatorName ?? (ctx as any)?.admin?.userName ?? '',
      action: input.action,
      targetType: input.targetType ?? null,
      targetId: input.targetId != null ? String(input.targetId) : null,
      beforeData: this.redact(input.before),
      afterData: this.redact(input.after),
      ip: (ctx as any)?.ip ?? null,
      requestId: input.requestId ?? (ctx as any)?.requestId ?? null,
    } as any);
  }
}
