/**
 * 缺陷修复专项测试（对应 QA BUG-001/002/003/005）：
 * - 开放 API / webhook 签名绑定「原始报文」，缺原文失败关闭
 * - 交易链路接入风控：拦截/复核分支
 * - 对账差错补单/冲正生成 recon_adjust 调整凭证
 * - 退款 / 转账编排记账
 */
import { createFakeOrm } from './_fake-orm';
import { PayAccountEntity } from '../../src/modules/pay/entity/account';
import { PayOrderEntity } from '../../src/modules/pay/entity/order';
import { PayWithdrawEntity } from '../../src/modules/pay/entity/withdraw';
import { PayVoucherEntity } from '../../src/modules/pay/entity/voucher';
import { PayEntryEntity } from '../../src/modules/pay/entity/entry';
import { PayIdempotencyEntity } from '../../src/modules/pay/entity/idempotency';
import { PayReconDiffEntity } from '../../src/modules/pay/entity/recon_diff';
import { PayAccountService } from '../../src/modules/pay/service/account';
import { PayIdempotencyService } from '../../src/modules/pay/service/idempotency';
import { PayLedgerService } from '../../src/modules/pay/service/ledger';
import { PayWithdrawService } from '../../src/modules/pay/service/withdraw';
import { PayReconService } from '../../src/modules/pay/service/recon';
import { PayTradeService } from '../../src/modules/pay/service/trade';
import { PaySignMiddleware } from '../../src/modules/pay/middleware/sign';
import { PayRawBodyMiddleware } from '../../src/modules/pay/middleware/raw-body';
import { CryptoUtil } from '../../src/modules/pay/service/crypto';

const payConfig: any = {
  currency: { default: 'USD' },
  withdraw: { manualReviewMinor: '100000' },
  channel: { circuitBreakerFails: 5, circuitBreakerTtl: 60 }
};

function ledgerBundle(env: any) {
  const accountSvc = new PayAccountService();
  (accountSvc as any).accountRepo = env.repo(PayAccountEntity);
  (accountSvc as any).getOrmManager = () => env.ds;

  const idemSvc = new PayIdempotencyService();
  (idemSvc as any).idemRepo = env.repo(PayIdempotencyEntity);

  const ledgerSvc = new PayLedgerService();
  (ledgerSvc as any).voucherRepo = env.repo(PayVoucherEntity);
  (ledgerSvc as any).idemService = idemSvc;
  (ledgerSvc as any).getOrmManager = () => env.ds;

  return { accountSvc, idemSvc, ledgerSvc };
}

describe('BUG-001 签名绑定原始报文 & 失败关闭', () => {
  function buildSignCtx(rawBody: string, overrideSign?: string) {
    const secret = 'sk_test_secret';
    const secretHash = CryptoUtil.sha256(secret);
    const ts = String(Date.now());
    const nonce = 'nonce-1';
    const canonical = `POST\n/pay/open\n${ts}\n${nonce}\n${rawBody}`;
    const sign =
      overrideSign ?? CryptoUtil.hmacSha256(secretHash, canonical);
    const ctx: any = {
      headers: {
        'x-api-key': 'ak',
        'x-timestamp': ts,
        'x-nonce': nonce,
        'x-signature': sign
      },
      method: 'POST',
      path: '/pay/open',
      request: { rawBody }
    };
    const mw = new PaySignMiddleware();
    (mw as any).apiKeyRepo = {
      findOne: async () => ({ id: 1, status: 1, merchantId: 'M1', secretHash })
    };
    (mw as any).midwayCache = {
      get: async () => null,
      set: async () => undefined
    };
    return { mw, ctx };
  }

  it('按 ctx.request.rawBody 原文验签通过（含换行/空格）', async () => {
    const rawBody = '{\n  "id": 1,\n  "status": "paid"\n}';
    const { mw, ctx } = buildSignCtx(rawBody);
    let passed = false;
    await (mw as any).resolve()(ctx, async () => {
      passed = true;
    });
    expect(passed).toBe(true);
    expect((ctx as any).payMerchantId).toBe('M1');
  });

  it('用重建报文（压掉空白）的签名必须失败：证明绑定原文', async () => {
    const rawBody = '{ "a": 1 }';
    const rebuilt = '{"a":1}';
    const secretHash = CryptoUtil.sha256('sk_test_secret');
    const ts = String(Date.now());
    // 攻击者按重建报文算签名
    const badSign = CryptoUtil.hmacSha256(
      secretHash,
      `POST\n/pay/open\n${ts}\nnonce-1\n${rebuilt}`
    );
    const { mw, ctx } = buildSignCtx(rawBody, badSign);
    await expect(
      (mw as any).resolve()(ctx, async () => undefined)
    ).rejects.toBeTruthy();
  });

  it('缺失原始报文时失败关闭（401）', async () => {
    const { mw, ctx } = buildSignCtx('x');
    (ctx.request as any).rawBody = undefined;
    await expect(
      (mw as any).resolve()(ctx, async () => undefined)
    ).rejects.toBeTruthy();
  });

  it('raw-body 中间件：有体无原文拒绝；无体归一为空串', async () => {
    const bodyMw = new PayRawBodyMiddleware();
    const withBody: any = {
      headers: { 'content-length': '5' },
      request: {}
    };
    await expect(
      (bodyMw as any).resolve()(withBody, async () => undefined)
    ).rejects.toBeTruthy();

    const noBody: any = { headers: {}, request: {} };
    let nexted = false;
    await (bodyMw as any).resolve()(noBody, async () => {
      nexted = true;
    });
    expect(nexted).toBe(true);
    expect(noBody.request.rawBody).toBe('');
  });
});

describe('BUG-002 交易链路风控接入', () => {
  function bootstrapWithdraw(riskResult: any) {
    const env = createFakeOrm();
    const { accountSvc, ledgerSvc } = ledgerBundle(env);
    const withdrawSvc = new PayWithdrawService();
    (withdrawSvc as any).withdrawRepo = env.repo(PayWithdrawEntity);
    (withdrawSvc as any).orderRepo = env.repo(PayOrderEntity);
    (withdrawSvc as any).ledgerService = ledgerSvc;
    (withdrawSvc as any).accountService = accountSvc;
    (withdrawSvc as any).riskService = {
      checkRisk: async () => riskResult
    };
    (withdrawSvc as any).payConfig = payConfig;
    return { env, withdrawSvc };
  }

  it('风控拦截(1)时提现被拒，且不落单', async () => {
    const { env, withdrawSvc } = bootstrapWithdraw({
      hit: true,
      action: 1,
      reasons: ['命中AML黑名单']
    });
    await expect(
      withdrawSvc.apply({
        merchantId: 'M1',
        amount: '1000',
        currency: 'USD',
        requestNo: 'RW1'
      })
    ).rejects.toBeTruthy();
    expect(env.all(PayOrderEntity).length).toBe(0);
  });

  it('风控复核(2)时提现进入待审核', async () => {
    const { withdrawSvc } = bootstrapWithdraw({
      hit: true,
      action: 2,
      reasons: ['日累计超限']
    });
    // 先给商户充值可用余额，避免冻结时因余额不足失败
    const accountSvc = (withdrawSvc as any).accountService;
    const ledgerSvc = (withdrawSvc as any).ledgerService;
    const avail = await accountSvc.ensureAccount(1, 1, 'M1', 'USD');
    const inTransit = await accountSvc.ensureAccount(3, 3, '0', 'USD');
    await ledgerSvc.post({
      bizType: 'deposit',
      bizNo: 'SEED-W',
      currency: 'USD',
      remark: '充值',
      entries: [
        { accountId: inTransit.id, direction: 1, amount: '100000' },
        { accountId: avail.id, direction: 2, amount: '100000' }
      ]
    });
    const w = await withdrawSvc.apply({
      merchantId: 'M1',
      amount: '1000',
      currency: 'USD',
      requestNo: 'RW2'
    });
    expect(w.reviewStatus).toBe(1);
    expect(w.riskHit).toBe(1);
  });
});

describe('BUG-003 对账差错调整凭证', () => {
  it('补单生成一张 recon_adjust 凭证且借贷平衡，差错状态更新', async () => {
    const env = createFakeOrm();
    const { accountSvc, ledgerSvc } = ledgerBundle(env);
    const reconSvc = new PayReconService();
    (reconSvc as any).diffRepo = env.repo(PayReconDiffEntity);
    (reconSvc as any).batchRepo = env.repo(PayReconDiffEntity); // 未用
    (reconSvc as any).billRepo = env.repo(PayReconDiffEntity); // 未用
    (reconSvc as any).orderRepo = env.repo(PayOrderEntity);
    (reconSvc as any).ledgerService = ledgerSvc;
    (reconSvc as any).accountService = accountSvc;
    (reconSvc as any).auditService = { record: async () => undefined };
    (reconSvc as any).payConfig = payConfig;

    const ins = await env.repo(PayReconDiffEntity).insert({
      batchId: 1,
      diffType: 2,
      orderNo: null,
      channelOrderNo: 'CH9001',
      platformAmount: '0',
      channelAmount: '5000',
      diffAmount: '5000',
      handleStatus: 1
    } as any);
    const diffId = (ins as any).identifiers[0].id;

    await reconSvc.handleDiff({
      id: diffId,
      handleStatus: 2,
      handleType: 'reissue',
      handlerId: 'admin',
      remark: '渠道有内部无，补单'
    });

    const vouchers = env.all(PayVoucherEntity);
    const adjust = vouchers.find(v => v.bizType === 'recon_adjust');
    expect(adjust).toBeTruthy();
    expect(adjust.bizNo).toBe(`DIFF${diffId}`);

    const entries = env
      .all(PayEntryEntity)
      .filter(e => e.voucherId === adjust.id);
    const debit = entries
      .filter(e => e.direction === 1)
      .reduce((s, e) => s + BigInt(e.amount), BigInt(0));
    const credit = entries
      .filter(e => e.direction === 2)
      .reduce((s, e) => s + BigInt(e.amount), BigInt(0));
    expect(debit.toString()).toBe(credit.toString());
    expect(debit.toString()).toBe('5000');

    const diffAfter = await env
      .repo(PayReconDiffEntity)
      .findOne({ where: { id: diffId } });
    expect(diffAfter.handleStatus).toBe(2);
  });

  it('挂账(4)不生成调整凭证', async () => {
    const env = createFakeOrm();
    const { accountSvc, ledgerSvc } = ledgerBundle(env);
    const reconSvc = new PayReconService();
    (reconSvc as any).diffRepo = env.repo(PayReconDiffEntity);
    (reconSvc as any).batchRepo = env.repo(PayReconDiffEntity);
    (reconSvc as any).billRepo = env.repo(PayReconDiffEntity);
    (reconSvc as any).orderRepo = env.repo(PayOrderEntity);
    (reconSvc as any).ledgerService = ledgerSvc;
    (reconSvc as any).accountService = accountSvc;
    (reconSvc as any).auditService = { record: async () => undefined };
    (reconSvc as any).payConfig = payConfig;

    const ins = await env.repo(PayReconDiffEntity).insert({
      batchId: 1,
      diffType: 3,
      platformAmount: '5000',
      channelAmount: '4900',
      diffAmount: '100',
      handleStatus: 1
    } as any);
    const diffId = (ins as any).identifiers[0].id;
    await reconSvc.handleDiff({
      id: diffId,
      handleStatus: 4,
      handleType: 'suspend',
      handlerId: 'admin'
    });
    expect(env.all(PayVoucherEntity).length).toBe(0);
  });
});

describe('BUG-005 退款 / 转账编排', () => {
  function bootstrapTrade() {
    const env = createFakeOrm();
    const { accountSvc, ledgerSvc } = ledgerBundle(env);

    const tradeSvc = new PayTradeService();
    (tradeSvc as any).orderRepo = env.repo(PayOrderEntity);
    (tradeSvc as any).ledgerService = ledgerSvc;
    (tradeSvc as any).accountService = accountSvc;
    (tradeSvc as any).payConfig = payConfig;

    const accByType = (t: number, ownerId?: string) =>
      env
        .all(PayAccountEntity)
        .filter(
          a => a.accountType === t && (!ownerId || a.ownerId === ownerId)
        );
    return { env, tradeSvc, accByType };
  }

  it('退款：商户可用减少、渠道在途减少，生成退款订单', async () => {
    const { env, tradeSvc, accByType } = bootstrapTrade();
    // 造一笔已成功充值 10000（商户 M1）
    await env.repo(PayOrderEntity).insert({
      orderNo: 'D100',
      merchantId: 'M1',
      type: 1,
      amount: '10000',
      fee: '0',
      currency: 'USD',
      status: 3,
      requestNo: 'RD100'
    } as any);

    // 直接记账一笔充值，模拟已入账余额（在途+10000、商户可用+10000）
    const accountSvc = (tradeSvc as any).accountService;
    const ledgerSvc = (tradeSvc as any).ledgerService;
    const avail = await accountSvc.ensureAccount(1, 1, 'M1', 'USD');
    const inTransit = await accountSvc.ensureAccount(3, 3, '0', 'USD');
    await ledgerSvc.post({
      bizType: 'deposit',
      bizNo: 'D100',
      currency: 'USD',
      remark: '充值成功',
      entries: [
        { accountId: inTransit.id, direction: 1, amount: '10000' },
        { accountId: avail.id, direction: 2, amount: '10000' }
      ]
    });

    const before = accByType(1, 'M1')[0].available;
    const refundOrder = await tradeSvc.refund({
      orderNo: 'D100',
      amount: '4000',
      requestNo: 'RF1',
      reason: '用户退款'
    });
    expect(refundOrder.type).toBe(3);
    const after = accByType(1, 'M1')[0].available;
    expect(BigInt(before) - BigInt(after)).toBe(BigInt(4000));
  });

  it('转账：转出减少、转入增加，金额守恒', async () => {
    const { tradeSvc, accByType } = bootstrapTrade();
    const accountSvc = (tradeSvc as any).accountService;
    const ledgerSvc = (tradeSvc as any).ledgerService;
    const from = await accountSvc.ensureAccount(1, 1, 'MA', 'USD');
    await accountSvc.ensureAccount(1, 1, 'MB', 'USD');
    const inTransit = await accountSvc.ensureAccount(3, 3, '0', 'USD');
    await ledgerSvc.post({
      bizType: 'deposit',
      bizNo: 'DA',
      currency: 'USD',
      remark: '充值',
      entries: [
        { accountId: inTransit.id, direction: 1, amount: '10000' },
        { accountId: from.id, direction: 2, amount: '10000' }
      ]
    });

    const order = await tradeSvc.transfer({
      fromMerchantId: 'MA',
      toMerchantId: 'MB',
      amount: '3000',
      currency: 'USD',
      requestNo: 'TF1'
    });
    expect(order.type).toBe(4);
    expect(accByType(1, 'MA')[0].available).toBe('7000');
    expect(accByType(1, 'MB')[0].available).toBe('3000');
  });
});
