import { Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayRiskRuleEntity } from '../entity/risk_rule';
import { PayBlacklistEntity } from '../entity/blacklist';
import { PayRiskEventEntity } from '../entity/risk_event';
import { PayOrderEntity } from '../entity/order';
import { nowStr } from './seq';

export interface RiskResult {
  hit: boolean;
  /** 1拦截 2复核 3放行 */
  action: number;
  reasons: string[];
  ruleId?: number;
}

/** 限额判定（纯函数）：单笔超限=拦截(1)，日/月累计超限=复核(2)，否则放行(3) */
export function evaluateLimit(
  amountMinor: string,
  limits: { singleLimit: string; dailyLimit: string; monthLimit: string },
  dailyUsed: string,
  monthUsed: string
): { action: number; reasons: string[] } {
  const amount = BigInt(String(amountMinor));
  const reasons: string[] = [];
  const single = BigInt(String(limits.singleLimit || '0'));
  const daily = BigInt(String(limits.dailyLimit || '0'));
  const month = BigInt(String(limits.monthLimit || '0'));
  if (single > BigInt(0) && amount > single) {
    reasons.push(`单笔 ${amount.toString()} 超过限额 ${single.toString()}`);
    return { action: 1, reasons };
  }
  let action = 3;
  if (daily > BigInt(0) && BigInt(String(dailyUsed || '0')) + amount > daily) {
    reasons.push('日累计超过限额');
    action = 2;
  }
  if (month > BigInt(0) && BigInt(String(monthUsed || '0')) + amount > month) {
    reasons.push('月累计超过限额');
    action = 2;
  }
  return { action, reasons };
}

/** 风控：黑名单 + KYC 限额 */
@Provide()
export class PayRiskService extends BaseService {
  @InjectEntityModel(PayRiskRuleEntity)
  ruleRepo: Repository<PayRiskRuleEntity>;

  @InjectEntityModel(PayBlacklistEntity)
  blacklistRepo: Repository<PayBlacklistEntity>;

  @InjectEntityModel(PayRiskEventEntity)
  eventRepo: Repository<PayRiskEventEntity>;

  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  async checkRisk(input: {
    merchantId: string;
    orderNo?: string;
    amount: string;
    currency: string;
    kycLevel?: number;
    matchValues?: string[];
  }): Promise<RiskResult> {
    const values = [input.merchantId, ...(input.matchValues || [])].filter(
      Boolean
    );
    // 黑名单
    const black = await this.blacklistRepo
      .createQueryBuilder('b')
      .where('b.status = 1')
      .andWhere('b.matchValue IN (:...vals)', { vals: values })
      .getOne();
    if (black) {
      const res: RiskResult = {
        hit: true,
        action: 1,
        reasons: [`命中${black.listType}黑名单`],
      };
      await this.recordEvent(input, res);
      return res;
    }

    const rule = await this.ruleRepo.findOne({
      where: {
        kycLevel: input.kycLevel || 0,
        currency: input.currency,
        status: 1,
      },
    });
    if (!rule) {
      return { hit: false, action: 3, reasons: ['无匹配限额规则'] };
    }

    const dailyUsed = await this.sumUsed(
      input.merchantId,
      input.currency,
      'day'
    );
    const monthUsed = await this.sumUsed(
      input.merchantId,
      input.currency,
      'month'
    );
    const evalRes = evaluateLimit(
      input.amount,
      {
        singleLimit: rule.singleLimit,
        dailyLimit: rule.dailyLimit,
        monthLimit: rule.monthLimit,
      },
      dailyUsed,
      monthUsed
    );
    const res: RiskResult = {
      hit: evalRes.action !== 3,
      action: evalRes.action,
      reasons: evalRes.reasons,
      ruleId: rule.id,
    };
    if (res.hit) await this.recordEvent(input, res);
    return res;
  }

  private async sumUsed(
    merchantId: string,
    currency: string,
    period: 'day' | 'month'
  ): Promise<string> {
    const now = new Date();
    const start =
      period === 'day'
        ? `${now.toISOString().slice(0, 10)} 00:00:00`
        : `${now.toISOString().slice(0, 7)}-01 00:00:00`;
    const row = await this.orderRepo
      .createQueryBuilder('o')
      .select('SUM(o.amount)', 'total')
      .where('o.merchantId = :m', { m: merchantId })
      .andWhere('o.currency = :c', { c: currency })
      .andWhere('o.status IN (2,3)')
      .andWhere('o.createTime >= :start', { start })
      .getRawOne();
    return String(row?.total || '0');
  }

  private async recordEvent(input: any, res: RiskResult) {
    await this.eventRepo.insert({
      orderNo: input.orderNo || null,
      merchantId: input.merchantId,
      ruleId: res.ruleId || null,
      hitType: res.action === 1 ? 'limit_exceed' : 'review',
      action: res.action,
      detail: JSON.stringify({ reasons: res.reasons, amount: input.amount }),
      status: 1,
      createTime: nowStr(),
    } as any);
  }

  async listEvents(page: number, size: number) {
    const [list, total] = await this.eventRepo.findAndCount({
      order: { id: 'DESC' },
      skip: (page - 1) * size,
      take: size,
    });
    return { list, total };
  }
}
