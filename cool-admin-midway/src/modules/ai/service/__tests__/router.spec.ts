import {
  AiRouterService,
  AiRouteCandidate,
  normalizeStrategy,
  orderByPriority,
  orderByWeighted,
  orderByFastest,
  orderByRandom,
  CB_FAIL_THRESHOLD,
} from '../router';
import { AiChannelEntity } from '../../entity/channel';

/** 构造测试用渠道（仅用到 id/status 等基础字段） */
function ch(id: number, extra: any = {}): AiChannelEntity {
  return { id, status: 1, weight: 1, priority: 0, ...extra } as any;
}

function cand(id: number, weight = 1, priority = 0): AiRouteCandidate {
  return { channel: ch(id), weight, priority };
}

/** 内存版缓存，替代 MidwayCache（忽略 TTL） */
class FakeCache {
  store = new Map<string, any>();
  async get<T>(key: string): Promise<T | undefined> {
    return this.store.get(key);
  }
  async set(key: string, value: any): Promise<void> {
    this.store.set(key, value);
  }
  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

describe('router 策略排序', () => {
  it('normalizeStrategy 非法回落 priority', () => {
    expect(normalizeStrategy('weighted')).toBe('weighted');
    expect(normalizeStrategy('bogus' as any)).toBe('priority');
    expect(normalizeStrategy(undefined)).toBe('priority');
  });

  it('priority：按优先级降序，同优先级稳定', () => {
    const out = orderByPriority([
      cand(1, 1, 10),
      cand(2, 1, 30),
      cand(3, 1, 10),
    ]);
    expect(out.map(e => e.channel.id)).toEqual([2, 1, 3]);
  });

  it('weighted：随机按权重抽完所有渠道（无放回）', () => {
    const items = [cand(1), cand(2), cand(3)];
    // rand 恒为 0.999 时依次抽到最后一个 -> [3,2,1]
    const out = orderByWeighted(items, () => 0.999);
    expect(out.map(e => e.channel.id)).toEqual([3, 2, 1]);
    // rand 恒为 0 时抽第一个 -> [1,2,3]
    const out2 = orderByWeighted(items, () => 0);
    expect(out2.map(e => e.channel.id)).toEqual([1, 2, 3]);
    // 结果集完整不丢
    expect(new Set(out.map(e => e.channel.id)).size).toBe(3);
  });

  it('fastest：EWMA 延迟升序，无记录排最后', () => {
    const out = orderByFastest([cand(1), cand(2), cand(3)], {
      1: 300,
      2: 100,
    });
    expect(out.map(e => e.channel.id)).toEqual([2, 1, 3]);
  });

  it('random：洗牌后集合不变', () => {
    const items = [cand(1), cand(2), cand(3), cand(4)];
    const out = orderByRandom(items, () => 0.5);
    expect(out.length).toBe(4);
    expect(out.map(e => e.channel.id).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe('router 熔断', () => {
  let svc: AiRouterService;
  let cache: FakeCache;
  let updates: any[];

  beforeEach(() => {
    svc = new AiRouterService();
    cache = new FakeCache();
    updates = [];
    (svc as any).midwayCache = cache;
    (svc as any).channelEntity = {
      update: async (id: number, patch: any) => {
        updates.push({ id, patch });
      },
      findOneBy: async () => ({ id: 1, status: 1 }),
    };
  });

  it('连续失败达阈值后打开熔断（60s 跳过）', async () => {
    for (let i = 0; i < CB_FAIL_THRESHOLD; i++) {
      expect(await svc.isCircuitOpen(1)).toBe(false);
      await svc.reportFail(1);
    }
    // 达到阈值 -> 打开
    expect(await svc.isCircuitOpen(1)).toBe(true);
    const last = updates[updates.length - 1];
    expect(last.id).toBe(1);
    expect(last.patch.status).toBe(3); // 熔断中
    expect(last.patch.failCount).toBe(CB_FAIL_THRESHOLD);
  });

  it('恢复探测成功 -> 清零并解除熔断', async () => {
    for (let i = 0; i < CB_FAIL_THRESHOLD; i++) await svc.reportFail(2);
    expect(await svc.isCircuitOpen(2)).toBe(true);
    await svc.reportSuccess(2);
    expect(await svc.isCircuitOpen(2)).toBe(false);
    const last = updates[updates.length - 1];
    // 只清失败计数，不再强行把状态改成启用（避免覆盖人工停用/维护）
    expect(last.patch).toEqual({ failCount: 0 });
  });

  it('reportSuccess 记录 EWMA 延迟', async () => {
    await svc.reportSuccess(3, 200);
    expect(await svc.getLatency(3)).toBe(200);
    await svc.reportSuccess(3, 400); // 0.7*200 + 0.3*400 = 260
    expect(Math.round((await svc.getLatency(3)) as number)).toBe(260);
  });
});
