import { Provide } from '@midwayjs/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CoolCommException } from '@cool-midway/core';
import { PayIdempotencyEntity } from '../entity/idempotency';

export type IdemLayer = 'request' | 'callback' | 'ledger';

export interface IdemOptions {
  layer: IdemLayer;
  key: string;
  bizType?: string;
  bizNo?: string;
  expireMs?: number;
}

/** 生成三层幂等键（纯函数，便于单测） */
export function buildIdemKey(opts: IdemOptions): string {
  const prefix =
    opts.layer === 'request' ? 'req' : opts.layer === 'callback' ? 'cb' : 'biz';
  return `${prefix}:${opts.bizType || ''}:${opts.key}`;
}

/**
 * 三层幂等统一封装（request / callback / ledger）
 * 依赖 pay_idempotency.idemKey 唯一索引：抢占式 INSERT，重复键即并发/重放，读已有结果返回。
 */
@Provide()
export class PayIdempotencyService {
  @InjectEntityModel(PayIdempotencyEntity)
  idemRepo: Repository<PayIdempotencyEntity>;

  async run<T>(opts: IdemOptions, fn: () => Promise<T>): Promise<T> {
    const idemKey = buildIdemKey(opts);
    const expireAt = String(Date.now() + (opts.expireMs || 24 * 3600 * 1000));
    let claimed = false;
    try {
      await this.idemRepo.insert({
        idemKey,
        layer: opts.layer,
        bizType: opts.bizType,
        bizNo: opts.bizNo,
        status: 1, // 处理中
        result: null,
        expireAt,
      } as any);
      claimed = true;
    } catch (e: any) {
      // 唯一键冲突：已有同键记录（并发或重放）
      const exist = await this.idemRepo.findOne({ where: { idemKey } });
      if (!exist) {
        throw e;
      }
      if (exist.status === 2) {
        return (exist.result ? JSON.parse(exist.result) : undefined) as T;
      }
      if (exist.status === 3) {
        throw new CoolCommException('该请求此前处理失败，请更换请求号重试');
      }
      throw new CoolCommException('该请求正在处理中，请勿重复提交');
    }
    try {
      const data = await fn();
      await this.idemRepo.update({ idemKey }, {
        status: 2,
        result: JSON.stringify(data ?? null),
      } as any);
      return data;
    } catch (err) {
      await this.idemRepo.update({ idemKey }, { status: 3 } as any);
      throw err;
    }
  }

  /** 仅查询某键是否已成功（不执行） */
  async getResult<T>(idemKey: string): Promise<T | null> {
    const exist = await this.idemRepo.findOne({ where: { idemKey } });
    if (exist && exist.status === 2 && exist.result) {
      return JSON.parse(exist.result) as T;
    }
    return null;
  }
}
