import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PayVoucherEntity } from '../entity/voucher';
import { PayEntryEntity } from '../entity/entry';
import { PayAccountEntity } from '../entity/account';
import { PayIdempotencyService } from './idempotency';

export interface VoucherEntryInput {
  accountId: number;
  /** 1借 2贷 */
  direction: 1 | 2;
  amount: string;
}

export interface VoucherInput {
  bizType: string;
  bizNo: string;
  requestNo?: string;
  currency: string;
  remark?: string;
  entries: VoucherEntryInput[];
}

/**
 * 借增贷减（资产类，正常余额在借方）的账户类型：
 * 3 渠道在途资产 属于资产；其余（用户可用/冻结、费用收入、分账应付、结算待付、平台自有）均在贷方。
 */
export function isDebitNormalAccount(accountType: number): boolean {
  return accountType === 3;
}

/**
 * 按账户正常余额方向换算带符号增量（正=增加该账户余额，负=减少）。
 * 全部 BigInt 运算。
 */
export function computeDelta(
  accountType: number,
  direction: 1 | 2,
  amount: string
): bigint {
  const amt = BigInt(String(amount));
  if (amt <= BigInt(0)) {
    throw new CoolCommException('分录金额必须大于 0');
  }
  const debitNormal = isDebitNormalAccount(accountType);
  const isDebit = direction === 1;
  if (debitNormal) {
    return isDebit ? amt : -amt;
  }
  return isDebit ? -amt : amt;
}

/** 借贷必平校验（Σ借 === Σ贷，BigInt 精确比较），不平衡直接抛错且不落库 */
export function assertBalanced(entries: VoucherEntryInput[]): void {
  if (!entries || entries.length < 2) {
    throw new CoolCommException('凭证至少需要 2 条分录');
  }
  let debit = BigInt(0);
  let credit = BigInt(0);
  for (const e of entries) {
    const amt = BigInt(String(e.amount));
    if (amt <= BigInt(0)) {
      throw new CoolCommException('分录金额必须大于 0');
    }
    if (e.direction === 1) debit += amt;
    else if (e.direction === 2) credit += amt;
    else throw new CoolCommException('分录方向非法');
  }
  if (debit !== credit) {
    throw new CoolCommException(
      `借贷不平衡：借 ${debit.toString()} ≠ 贷 ${credit.toString()}`
    );
  }
}

/**
 * ★ 复式记账内核：全部资金动作的唯一落库入口。
 * 单事务写 voucher + entry + 账户余额；余额靠条件更新防透支；BigInt 精度。
 */
@Provide()
export class PayLedgerService extends BaseService {
  @InjectEntityModel(PayVoucherEntity)
  voucherRepo: Repository<PayVoucherEntity>;

  @Inject()
  idemService: PayIdempotencyService;

  private genVoucherNo(): string {
    const d = new Date();
    const pad = (n: number, l = 2) => String(n).padStart(l, '0');
    const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(
      d.getDate()
    )}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `V${ts}${rnd}`;
  }

  private async applyDelta(
    manager: EntityManager,
    account: PayAccountEntity,
    delta: bigint
  ): Promise<void> {
    const isFrozen = account.accountType === 2;
    const col = isFrozen ? 'frozen' : 'available';
    if (delta >= BigInt(0)) {
      await manager
        .createQueryBuilder()
        .update(PayAccountEntity)
        .set({
          [col]: () => `${col} + ${delta.toString()}`,
          balance: () => `balance + ${delta.toString()}`,
          version: () => 'version + 1',
        } as any)
        .where('id = :id', { id: account.id })
        .execute();
    } else {
      const abs = (-delta).toString();
      const res = await manager
        .createQueryBuilder()
        .update(PayAccountEntity)
        .set({
          [col]: () => `${col} - ${abs}`,
          balance: () => `balance - ${abs}`,
          version: () => 'version + 1',
        } as any)
        .where(`id = :id AND ${col} >= :abs`, { id: account.id, abs })
        .execute();
      if (!res.affected) {
        throw new CoolCommException(
          `账户余额不足（账户 ${account.id}，需扣减 ${abs}）`
        );
      }
    }
  }

  async post(
    input: VoucherInput
  ): Promise<{ voucherNo: string; voucherId: number }> {
    if (!input.entries || input.entries.length < 2) {
      throw new CoolCommException('凭证至少需要 2 条分录');
    }
    // 币种一致
    for (const e of input.entries) {
      if (!e.amount) throw new CoolCommException('分录金额不能为空');
    }
    // 借 = 贷
    assertBalanced(input.entries);

    // 记账层幂等：同一 bizType:bizNo 只生成一张凭证
    return this.idemService.run(
      {
        layer: 'ledger',
        key: `${input.bizType}:${input.bizNo}`,
        bizType: input.bizType,
        bizNo: input.bizNo,
      },
      async () => {
        return this.getOrmManager().transaction(async manager => {
          const voucherNo = this.genVoucherNo();
          const vr = await manager.insert(PayVoucherEntity, {
            voucherNo,
            bizType: input.bizType,
            bizNo: input.bizNo,
            requestNo: input.requestNo ?? null,
            currency: input.currency,
            status: 1,
            remark: input.remark ?? null,
          } as any);
          const voucherId = (vr.identifiers[0] as any).id as number;

          for (const e of input.entries) {
            const acc = await manager.findOne(PayAccountEntity, {
              where: { id: e.accountId },
            });
            if (!acc) {
              throw new CoolCommException(`账户不存在: ${e.accountId}`);
            }
            if (acc.currency !== input.currency) {
              throw new CoolCommException(
                `账户币种(${acc.currency})与凭证币种(${input.currency})不一致`
              );
            }
            const delta = computeDelta(acc.accountType, e.direction, e.amount);
            await this.applyDelta(manager, acc, delta);
            const after = await manager.findOne(PayAccountEntity, {
              where: { id: acc.id },
            });
            await manager.insert(PayEntryEntity, {
              voucherId,
              accountId: acc.id,
              direction: e.direction,
              amount: String(e.amount),
              currency: input.currency,
              balanceAfter: after ? after.balance : '0',
            } as any);
          }
          return { voucherNo, voucherId };
        });
      }
    );
  }

  /** 按凭证号查询凭证链 */
  async getVoucherChain(voucherId: number) {
    const voucher = await this.voucherRepo.findOne({
      where: { id: voucherId },
    });
    const entries = await this.getOrmManager()
      .getRepository(PayEntryEntity)
      .find({ where: { voucherId } });
    return { voucher, entries };
  }

  /** 按业务单号查所有凭证（订单详情凭证链） */
  async findByBiz(bizType: string, bizNo: string) {
    return this.voucherRepo.find({ where: { bizType, bizNo } });
  }
}
