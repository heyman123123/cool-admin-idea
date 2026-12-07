import { Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayAccountEntity } from '../entity/account';

/**
 * 账户服务：按 uk_account 幂等创建；余额查询以分录推导为准（写账唯一入口在 LedgerService）
 */
@Provide()
export class PayAccountService extends BaseService {
  @InjectEntityModel(PayAccountEntity)
  accountRepo: Repository<PayAccountEntity>;

  /** 幂等创建账户（并发靠唯一索引兜底） */
  async ensureAccount(
    accountType: number,
    ownerType: number,
    ownerId: string | number,
    currency: string
  ): Promise<PayAccountEntity> {
    const oid = String(ownerId ?? '0');
    let acc = await this.accountRepo.findOne({
      where: { accountType, ownerType, ownerId: oid, currency },
    });
    if (acc) return acc;
    try {
      await this.accountRepo.insert({
        accountType,
        ownerType,
        ownerId: oid,
        currency,
        accountNo: `ACC${accountType}${ownerType}${oid}${currency}`,
        available: '0',
        frozen: '0',
        balance: '0',
        version: 0,
        status: 1,
      } as any);
    } catch (e) {
      // 并发下唯一键冲突，重新查询
    }
    acc = await this.accountRepo.findOne({
      where: { accountType, ownerType, ownerId: oid, currency },
    });
    return acc;
  }

  async findAccounts(
    ownerType: number,
    ownerId: string | number,
    currency?: string
  ): Promise<PayAccountEntity[]> {
    const where: any = { ownerType, ownerId: String(ownerId ?? '0') };
    if (currency) where.currency = currency;
    return this.accountRepo.find({ where });
  }

  async infoById(id: number): Promise<PayAccountEntity> {
    return this.accountRepo.findOne({ where: { id } });
  }

  /** 账户可用/冻结/余额字符串（展示用） */
  async balances(accountId: number) {
    const acc = await this.accountRepo.findOne({ where: { id: accountId } });
    if (!acc) return null;
    return {
      available: acc.available,
      frozen: acc.frozen,
      balance: acc.balance,
    };
  }
}
