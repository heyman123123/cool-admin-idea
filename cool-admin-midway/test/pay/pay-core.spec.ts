import {
  toMinor,
  fromMinor,
  format,
  calcFee,
  sumMinor,
} from '../../src/modules/pay/service/money';
import {
  computeDelta,
  assertBalanced,
  isDebitNormalAccount,
} from '../../src/modules/pay/service/ledger';
import {
  validateSplitItems,
  computeSplitAllocation,
} from '../../src/modules/pay/service/split';
import { evaluateLimit } from '../../src/modules/pay/service/risk';
import { buildIdemKey } from '../../src/modules/pay/service/idempotency';

describe('money 金额工具', () => {
  it('十进制字符串转最小单位', () => {
    expect(toMinor('12.34', 2)).toBe('1234');
    expect(toMinor('0.09', 2)).toBe('9');
    expect(toMinor('100', 2)).toBe('10000');
    expect(toMinor('-1.5', 2)).toBe('-150');
  });

  it('超精度向下截断，不虚增', () => {
    expect(toMinor('1.239', 2)).toBe('123');
  });

  it('最小单位转十进制与千分位', () => {
    expect(fromMinor('123450', 2)).toBe('1234.50');
    expect(format('123450', 2)).toBe('1,234.50');
    expect(format('-123450', 2)).toBe('-1,234.50');
  });

  it('手续费 floor(amount*rateBp/10000)', () => {
    expect(calcFee('1000', 300)).toBe('30');
    expect(calcFee('999', 300)).toBe('29');
  });

  it('求和', () => {
    expect(sumMinor(['100', '200', '-50'])).toBe('250');
  });
});

describe('ledger 记账内核', () => {
  it('仅渠道在途为借方常态账户', () => {
    expect(isDebitNormalAccount(3)).toBe(true);
    expect(isDebitNormalAccount(1)).toBe(false);
    expect(isDebitNormalAccount(4)).toBe(false);
  });

  it('带符号增量：资产类借增贷减、负债类贷增借减', () => {
    expect(computeDelta(3, 1, '100')).toBe(BigInt(100));
    expect(computeDelta(3, 2, '100')).toBe(BigInt(-100));
    expect(computeDelta(1, 2, '100')).toBe(BigInt(100));
    expect(computeDelta(1, 1, '100')).toBe(BigInt(-100));
  });

  it('非法金额与方向抛错', () => {
    expect(() => computeDelta(1, 1, '0')).toThrow();
    expect(() => computeDelta(1, 1, '-5')).toThrow();
  });

  it('借贷必平校验', () => {
    expect(() =>
      assertBalanced([
        { accountId: 1, direction: 1, amount: '100' },
        { accountId: 2, direction: 2, amount: '100' },
      ])
    ).not.toThrow();
    expect(() =>
      assertBalanced([
        { accountId: 1, direction: 1, amount: '100' },
        { accountId: 2, direction: 2, amount: '90' },
      ])
    ).toThrow();
    expect(() =>
      assertBalanced([{ accountId: 1, direction: 1, amount: '100' }])
    ).toThrow();
  });
});

describe('split 分账纯函数', () => {
  it('比例合计必须 10000bp', () => {
    expect(
      validateSplitItems([
        { receiverId: 'a', method: 1, value: 7000 },
        { receiverId: 'b', method: 1, value: 3000 },
      ]).valid
    ).toBe(true);
    const bad = validateSplitItems([
      { receiverId: 'a', method: 1, value: 7000 },
      { receiverId: 'b', method: 1, value: 2000 },
    ]);
    expect(bad.valid).toBe(false);
    expect(bad.diffBp).toBe(1000);
  });

  it('分配金额 Σ=订单金额，余数归最高优先级', () => {
    const r = computeSplitAllocation('1000', [
      { receiverId: 'a', method: 1, value: 3333, priority: 1 },
      { receiverId: 'b', method: 1, value: 6666, priority: 0 },
    ]);
    const total = r.reduce((s, x) => s + BigInt(x.amount), BigInt(0));
    expect(total.toString()).toBe('1000');
    // 余数 1 分归 priority 最高的 a
    expect(r.find(x => x.receiverId === 'a')!.amount).toBe('334');
  });

  it('合计超过订单金额抛错', () => {
    expect(() =>
      computeSplitAllocation('100', [
        { receiverId: 'a', method: 2, value: 80 },
        { receiverId: 'b', method: 2, value: 80 },
      ])
    ).toThrow();
  });
});

describe('risk 限额判定', () => {
  const limits = { singleLimit: '1000', dailyLimit: '5000', monthLimit: '50000' };
  it('单笔超限拦截', () => {
    expect(evaluateLimit('1500', limits, '0', '0').action).toBe(1);
  });
  it('日累计超限复核', () => {
    expect(evaluateLimit('600', limits, '4600', '0').action).toBe(2);
  });
  it('正常放行', () => {
    expect(evaluateLimit('100', limits, '0', '0').action).toBe(3);
  });
});

describe('idempotency 幂等键', () => {
  it('三层前缀', () => {
    expect(buildIdemKey({ layer: 'request', bizType: 'deposit', key: 'r1' })).toBe(
      'req:deposit:r1'
    );
    expect(buildIdemKey({ layer: 'callback', key: 'c1' })).toBe('cb::c1');
    expect(buildIdemKey({ layer: 'ledger', bizType: 'split', key: 'D1' })).toBe(
      'biz:split:D1'
    );
  });
});
