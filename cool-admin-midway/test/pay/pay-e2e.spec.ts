/**
 * 支付中台端到端链路（无 DB 依赖）：用内存 ORM 替身驱动**真实服务代码**，
 * 从充值 → 提现冻结 → 审核 → 驳回解冻 → 出款结算，跑到终态并核对余额与借贷平衡。
 * 目的：验证资金状态机与复式记账内核在多步流转后仍然守恒（单函数断言覆盖不到）。
 */
import { createFakeOrm } from './_fake-orm';
import { PayAccountEntity } from '../../src/modules/pay/entity/account';
import { PayOrderEntity } from '../../src/modules/pay/entity/order';
import { PayWithdrawEntity } from '../../src/modules/pay/entity/withdraw';
import { PayVoucherEntity } from '../../src/modules/pay/entity/voucher';
import { PayEntryEntity } from '../../src/modules/pay/entity/entry';
import { PayIdempotencyEntity } from '../../src/modules/pay/entity/idempotency';
import { PayAccountService } from '../../src/modules/pay/service/account';
import { PayIdempotencyService } from '../../src/modules/pay/service/idempotency';
import { PayLedgerService } from '../../src/modules/pay/service/ledger';
import { PayDepositService } from '../../src/modules/pay/service/deposit';
import { PayWithdrawService } from '../../src/modules/pay/service/withdraw';

const payConfig: any = {
  currency: { default: 'USD' },
  withdraw: { manualReviewMinor: '100000' },
  channel: { circuitBreakerFails: 5, circuitBreakerTtl: 60 }
};

function bootstrap() {
  const env = createFakeOrm();

  const accountSvc = new PayAccountService();
  (accountSvc as any).accountRepo = env.repo(PayAccountEntity);
  (accountSvc as any).getOrmManager = () => env.ds;

  const idemSvc = new PayIdempotencyService();
  (idemSvc as any).idemRepo = env.repo(PayIdempotencyEntity);

  const ledgerSvc = new PayLedgerService();
  (ledgerSvc as any).voucherRepo = env.repo(PayVoucherEntity);
  (ledgerSvc as any).idemService = idemSvc;
  (ledgerSvc as any).getOrmManager = () => env.ds;

  // 风控替身：默认放行（风控接入的专门断言见 pay-fixes.spec.ts）
  const riskStub = {
    checkRisk: async () => ({ hit: false, action: 3, reasons: [] })
  };

  const depositSvc = new PayDepositService();
  (depositSvc as any).orderRepo = env.repo(PayOrderEntity);
  (depositSvc as any).ledgerService = ledgerSvc;
  (depositSvc as any).accountService = accountSvc;
  (depositSvc as any).riskService = riskStub;
  (depositSvc as any).payConfig = payConfig;

  const withdrawSvc = new PayWithdrawService();
  (withdrawSvc as any).withdrawRepo = env.repo(PayWithdrawEntity);
  (withdrawSvc as any).orderRepo = env.repo(PayOrderEntity);
  (withdrawSvc as any).ledgerService = ledgerSvc;
  (withdrawSvc as any).accountService = accountSvc;
  (withdrawSvc as any).riskService = riskStub;
  (withdrawSvc as any).payConfig = payConfig;

  const accByType = (t: number) =>
    env.all(PayAccountEntity).filter(a => a.accountType === t);

  return { env, accountSvc, depositSvc, withdrawSvc, accByType };
}

describe('支付中台端到端资金链路', () => {
  it('充值→提现冻结→审核通过→驳回解冻→出款结算，余额守恒且每张凭证借贷平衡', async () => {
    const { env, depositSvc, withdrawSvc, accByType } = bootstrap();

    // 1) 充值 100.00，手续费 3.00
    await env.repo(PayOrderEntity).insert({
      orderNo: 'D1',
      merchantId: 'M1',
      type: 1,
      amount: '10000',
      fee: '300',
      currency: 'USD',
      status: 2,
      requestNo: 'R1'
    });
    const p1 = await depositSvc.confirmPaid('D1');
    expect(p1.voucherNo).toBeTruthy();

    let avail = accByType(1)[0];
    let frozen = accByType(2)[0];
    let inTransit = accByType(3)[0];
    let feeIncome = accByType(4)[0];
    expect(avail.available).toBe('9700');
    expect(feeIncome.available).toBe('300');
    expect(inTransit.available).toBe('10000');

    // 2) 幂等重放：同一订单再确认一次，不重复记账
    const p1b = await depositSvc.confirmPaid('D1');
    expect(p1b.voucherNo).toBe(p1.voucherNo);
    expect(env.all(PayVoucherEntity).length).toBe(1);
    expect(env.all(PayEntryEntity).length).toBe(3);

    // 3) 提现 50.00（低于人工复核阈值 1000.00）：冻结
    const w1 = await withdrawSvc.apply({
      merchantId: 'M1',
      amount: '5000',
      fee: '0',
      currency: 'USD',
      requestNo: 'R2'
    });
    expect(w1.reviewStatus).toBe(2);
    avail = accByType(1)[0];
    frozen = accByType(2)[0];
    expect(avail.available).toBe('4700');
    expect(frozen.frozen).toBe('5000');

    // 4) 出款成功结算：冻结清零，资金进在途
    await withdrawSvc.settleSuccess(w1, 'CH-1');
    avail = accByType(1)[0];
    frozen = accByType(2)[0];
    inTransit = accByType(3)[0];
    expect(frozen.frozen).toBe('0');
    // 出款结算：贷方「渠道在途资产」→ 在途减少（10000 充值 - 5000 出款 = 5000）
    expect(inTransit.available).toBe('5000');
    const w1After = await env.repo(PayWithdrawEntity).findOne({ where: { id: w1.id } });
    expect(w1After.status).toBe(3);

    // 5) 余额不足必须拒绝（防透支）
    await expect(
      withdrawSvc.apply({
        merchantId: 'M1',
        amount: '999999',
        fee: '0',
        currency: 'USD',
        requestNo: 'R3'
      })
    ).rejects.toBeTruthy();
    // 事务回滚：失败的提现不得留下任何凭证
    expect(env.all(PayVoucherEntity).length).toBe(3);

    // 6) 再充值 3000.00（无手续费），凑够大额提现
    await env.repo(PayOrderEntity).insert({
      orderNo: 'D2',
      merchantId: 'M1',
      type: 1,
      amount: '300000',
      fee: '0',
      currency: 'USD',
      status: 2,
      requestNo: 'R4'
    });
    await depositSvc.confirmPaid('D2');

    // 7) 大额提现 1500.00（≥阈值）需人工复核；通过后再驳回 → 解冻回可用
    const w2 = await withdrawSvc.apply({
      merchantId: 'M1',
      amount: '150000',
      fee: '0',
      currency: 'USD',
      requestNo: 'R5'
    });
    expect(w2.reviewStatus).toBe(1);
    await withdrawSvc.approve(w2.id, 'admin');
    await withdrawSvc.reject(w2.id, 'admin', '风控核实');
    avail = accByType(1)[0];
    frozen = accByType(2)[0];
    expect(frozen.frozen).toBe('0');
    expect(avail.available).toBe('304700');
    const w2After = await env.repo(PayWithdrawEntity).findOne({ where: { id: w2.id } });
    expect(w2After.status).toBe(5);

    // 8) 终态校验：全局 Σ借 = Σ贷，且每张凭证都平衡
    const entries = env.all(PayEntryEntity);
    let debit = BigInt(0);
    let credit = BigInt(0);
    const byVoucher: Record<string, { d: bigint; c: bigint }> = {};
    for (const e of entries) {
      const amt = BigInt(String(e.amount));
      const slot = (byVoucher[e.voucherId] = byVoucher[e.voucherId] || { d: BigInt(0), c: BigInt(0) });
      if (e.direction === 1) {
        debit += amt;
        slot.d += amt;
      } else {
        credit += amt;
        slot.c += amt;
      }
    }
    expect(debit.toString()).toBe(credit.toString());
    expect(env.all(PayVoucherEntity).length).toBe(6);
    Object.values(byVoucher).forEach(v => expect(v.d.toString()).toBe(v.c.toString()));

    // 汇总输出（终态账户快照）
    const snapshot = env
      .all(PayAccountEntity)
      .map(a => `type${a.accountType}:avail=${a.available},frozen=${a.frozen}`)
      .join(' | ');
    // eslint-disable-next-line no-console
    console.log(
      `[E2E] vouchers=${env.all(PayVoucherEntity).length} entries=${entries.length} debit=${debit.toString()} credit=${credit.toString()} accounts=[${snapshot}]`
    );
  });
});
