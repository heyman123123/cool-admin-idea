import { InjectClient, Provide } from '@midwayjs/core';
import { CachingFactory, MidwayCache } from '@midwayjs/cache-manager';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository, In } from 'typeorm';
import { AiRouteEntity } from '../entity/route';
import { AiChannelEntity } from '../entity/channel';

/** 选路策略 */
export type AiRouteStrategy = 'priority' | 'weighted' | 'fastest' | 'random';

/** 候选渠道（把路由池配置与渠道实体合并后的中间结构） */
export interface AiRouteCandidate {
  channel: AiChannelEntity;
  weight: number;
  priority: number;
}

/** 熔断参数：连续失败阈值 */
export const CB_FAIL_THRESHOLD = 5;
/** 熔断参数：打开后跳过窗口（60s） */
export const CB_OPEN_MS = 60 * 1000;
/** 半开探测租约：探测请求在该时间内有效，避免并发探测 */
export const CB_PROBE_MS = 10 * 1000;
/** 渠道状态：0 停用 / 1 启用 / 3 熔断中 */
const CB_STATUS_NORMAL = 1;
const CB_STATUS_OPEN = 3;
/** 失败计数窗口（10 分钟无失败则自然清零） */
export const CB_FAIL_WINDOW_MS = 10 * 60 * 1000;
/** 延迟 EWMA 缓存 TTL（10 分钟） */
export const LAT_TTL_MS = 10 * 60 * 1000;
/** EWMA 权重：新样本占比 */
export const LAT_EWMA_ALPHA = 0.3;

/** 合法策略集合 */
export const AI_ROUTE_STRATEGIES: AiRouteStrategy[] = [
  'priority',
  'weighted',
  'fastest',
  'random',
];

/**
 * 归一化策略名：非法值回落到 priority
 */
export function normalizeStrategy(strategy?: string): AiRouteStrategy {
  return AI_ROUTE_STRATEGIES.includes(strategy as AiRouteStrategy)
    ? (strategy as AiRouteStrategy)
    : 'priority';
}

/**
 * priority：优先级降序（priority 大者优先），同优先级保持原始顺序
 */
export function orderByPriority(items: AiRouteCandidate[]): AiRouteCandidate[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const diff = b.item.priority - a.item.priority;
      return diff !== 0 ? diff : a.index - b.index;
    })
    .map(e => e.item);
}

/**
 * weighted：加权随机（无放回，权重归一后逐个抽），weight<=0 视为 1
 * @param rand 可注入的随机源，默认 Math.random（便于单测确定性）
 */
export function orderByWeighted(
  items: AiRouteCandidate[],
  rand: () => number = Math.random
): AiRouteCandidate[] {
  const pool = items.map(item => ({
    item,
    w: item.weight > 0 ? item.weight : 1,
  }));
  const ordered: AiRouteCandidate[] = [];
  while (pool.length > 0) {
    const total = pool.reduce((sum, e) => sum + e.w, 0);
    let r = rand() * total;
    let idx = 0;
    for (; idx < pool.length; idx++) {
      r -= pool[idx].w;
      if (r <= 0) break;
    }
    // 浮点兜底：随机值落在末尾之外时取最后一个
    if (idx >= pool.length) idx = pool.length - 1;
    ordered.push(pool[idx].item);
    pool.splice(idx, 1);
  }
  return ordered;
}

/**
 * fastest：按 EWMA 延迟升序（无延迟记录视为 +Infinity 排最后），稳定排序
 */
export function orderByFastest(
  items: AiRouteCandidate[],
  latencyMap: Record<number, number>
): AiRouteCandidate[] {
  const rank = (id: number) => {
    const v = latencyMap[id];
    return typeof v === 'number' && isFinite(v) && v >= 0
      ? v
      : Number.POSITIVE_INFINITY;
  };
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const diff = rank(a.item.channel.id) - rank(b.item.channel.id);
      if (diff !== 0 && !Number.isNaN(diff)) return diff;
      return a.index - b.index;
    })
    .map(e => e.item);
}

/**
 * random：Fisher-Yates 洗牌
 */
export function orderByRandom(
  items: AiRouteCandidate[],
  rand: () => number = Math.random
): AiRouteCandidate[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * 路由熔断服务
 * - 四策略选渠道（priority / weighted / fastest / random）
 * - Redis 熔断：连续失败达阈值 -> 打开 60s 跳过 -> 恢复探测成功后清零
 */
@Provide()
export class AiRouterService {
  @InjectEntityModel(AiRouteEntity)
  routeEntity: Repository<AiRouteEntity>;

  @InjectEntityModel(AiChannelEntity)
  channelEntity: Repository<AiChannelEntity>;

  @InjectClient(CachingFactory, 'default')
  midwayCache: MidwayCache;

  /** 连续失败计数 key */
  private failKey(channelId: number): string {
    return `ai:cb:fail:${channelId}`;
  }

  /** 熔断打开标记 key（存在即跳过），值为 { openedAt } */
  private openKey(channelId: number): string {
    return `ai:cb:open:${channelId}`;
  }

  /** EWMA 延迟 key */
  private latencyKey(channelId: number): string {
    return `ai:lat:${channelId}`;
  }

  /**
   * 读取模型的路由策略（无路由返回 null）
   */
  async getRoute(modelName: string): Promise<AiRouteEntity | null> {
    if (!modelName) {
      return null;
    }
    return this.routeEntity.findOne({
      where: { modelName, status: 1 },
      order: { id: 'ASC' },
    });
  }

  /** 半开探测标记 key（存在表示已有请求在探测） */
  private probeKey(channelId: number): string {
    return `ai:cb:probe:${channelId}`;
  }

  /**
   * 渠道当前是否应被跳过（含半开放行）。
   *
   * - 无打开标记：正常参与
   * - 打开且未到窗口：跳过
   * - 已过窗口：只放行一个探测请求，其余继续跳过，避免雪崩式恢复
   */
  async isCircuitOpen(channelId: number): Promise<boolean> {
    const opened = await this.midwayCache.get<any>(this.openKey(channelId));
    if (!opened) {
      return false;
    }
    const openedAt = Number(opened && opened.openedAt) || 0;
    if (openedAt && Date.now() - openedAt < CB_OPEN_MS) {
      return true;
    }
    // 半开：抢到探测标记的请求放行，其余继续跳过
    const probing = await this.midwayCache.get(this.probeKey(channelId));
    if (probing) {
      return true;
    }
    await this.midwayCache.set(this.probeKey(channelId), 1, CB_PROBE_MS);
    return false;
  }

  /**
   * 解析路由池 -> 候选渠道，并按策略排序、过滤停用/排除/熔断
   * @param modelName 对外逻辑模型名
   * @param excludeChannelIds 本轮已失败需排除的渠道
   */
  async pick(
    modelName: string,
    excludeChannelIds: number[] = []
  ): Promise<AiChannelEntity[]> {
    const route = await this.getRoute(modelName);
    const strategy = normalizeStrategy(route?.strategy);

    const pool = await this.buildPool(modelName, route);
    const exclude = new Set((excludeChannelIds || []).map(Number));

    // 过滤：停用(0) / 显式排除 / 熔断跳过窗口
    const filtered: AiRouteCandidate[] = [];
    for (const cand of pool) {
      const id = cand.channel.id;
      if (exclude.has(id)) continue;
      if (Number(cand.channel.status) === 0) continue;
      if (await this.isCircuitOpen(id)) continue;
      filtered.push(cand);
    }

    const ordered = await this.order(filtered, strategy);

    // 无数据可排序时也要保证稳定：兜底原样返回过滤后的顺序
    return (ordered.length > 0 ? ordered : filtered).map(e => e.channel);
  }

  /**
   * 预告命中渠道（AC-10），不改变任何状态
   */
  async preview(
    modelName: string
  ): Promise<{ channel: AiChannelEntity | null; strategy: string }> {
    const route = await this.getRoute(modelName);
    const strategy = normalizeStrategy(route?.strategy);
    const channels = await this.pick(modelName);
    return { channel: channels.length > 0 ? channels[0] : null, strategy };
  }

  /**
   * 上报一次成功：清零熔断计数、解除跳过、恢复渠道状态，并更新 EWMA 延迟
   * @param latencyMs 本次上游耗时（可选，用于 fastest 策略）
   */
  async reportSuccess(channelId: number, latencyMs?: number): Promise<void> {
    if (!channelId) return;
    await this.midwayCache.del(this.failKey(channelId));
    await this.midwayCache.del(this.openKey(channelId));
    await this.midwayCache.del(this.probeKey(channelId));
    if (typeof latencyMs === 'number' && latencyMs >= 0) {
      await this.recordLatency(channelId, latencyMs);
    }
    // 只把「熔断中(3)」恢复为启用；停用(0)/维护等人工状态一律不覆盖
    const channel = await this.channelEntity.findOneBy({ id: channelId });
    if (channel && Number(channel.status) === CB_STATUS_OPEN) {
      await this.channelEntity.update(channelId, {
        status: CB_STATUS_NORMAL,
        failCount: 0,
      });
    } else if (channel && Number(channel.failCount) !== 0) {
      await this.channelEntity.update(channelId, { failCount: 0 });
    }
  }

  /**
   * 上报一次失败：累计连续失败，达阈值则打开熔断 60s 并把渠道置「熔断中」
   */
  async reportFail(channelId: number): Promise<void> {
    if (!channelId) return;
    const prev =
      Number(await this.midwayCache.get<number>(this.failKey(channelId))) || 0;
    const next = prev + 1;
    await this.midwayCache.set(
      this.failKey(channelId),
      next,
      CB_FAIL_WINDOW_MS
    );

    if (next >= CB_FAIL_THRESHOLD) {
      // 打开熔断：60s 内跳过，记录打开时刻供审计
      await this.midwayCache.set(
        this.openKey(channelId),
        { openedAt: Date.now(), failCount: next },
        CB_OPEN_MS + CB_PROBE_MS
      );
      await this.channelEntity.update(channelId, {
        status: 3, // 熔断中
        failCount: next,
      });
      // 打开后清零连续计数，让 60s 后的恢复探测重新计数
      await this.midwayCache.del(this.failKey(channelId));
    } else {
      await this.channelEntity.update(channelId, { failCount: next });
    }
  }

  /**
   * 记录一次上游耗时，维护 EWMA（fastest 策略使用）
   */
  async recordLatency(channelId: number, latencyMs: number): Promise<void> {
    if (!channelId || typeof latencyMs !== 'number' || latencyMs < 0) return;
    const prev = Number(
      await this.midwayCache.get<number>(this.latencyKey(channelId))
    );
    const next =
      isFinite(prev) && prev > 0
        ? prev * (1 - LAT_EWMA_ALPHA) + latencyMs * LAT_EWMA_ALPHA
        : latencyMs;
    await this.midwayCache.set(this.latencyKey(channelId), next, LAT_TTL_MS);
  }

  /**
   * 读取渠道当前 EWMA 延迟（无记录返回 undefined）
   */
  async getLatency(channelId: number): Promise<number | undefined> {
    const v = await this.midwayCache.get<number>(this.latencyKey(channelId));
    return typeof v === 'number' ? v : undefined;
  }

  /**
   * 构建候选池：优先用路由渠道池，缺失时按渠道支持模型兜底
   */
  private async buildPool(
    modelName: string,
    route: AiRouteEntity | null
  ): Promise<AiRouteCandidate[]> {
    const routeItems = this.parseRouteChannels(route?.channels);
    if (routeItems.length > 0) {
      const ids = routeItems.map(e => e.channelId);
      const channels = await this.channelEntity.findBy({ id: In(ids) });
      const map = new Map(channels.map(c => [Number(c.id), c]));
      const pool: AiRouteCandidate[] = [];
      for (const item of routeItems) {
        if (item.enabled === false) continue;
        const channel = map.get(item.channelId);
        if (!channel) continue;
        pool.push({
          channel,
          weight:
            typeof item.weight === 'number' ? item.weight : channel.weight,
          priority:
            typeof item.priority === 'number'
              ? item.priority
              : channel.priority,
        });
      }
      return pool;
    }

    // 兜底：无路由配置时，按渠道 models 字段包含该模型名筛选
    const channels = await this.channelEntity
      .createQueryBuilder('c')
      .where('c.status in (:...statuses)', { statuses: [1, 2] })
      .andWhere('c.models LIKE :m', { m: `%${modelName}%` })
      .getMany();
    return channels.map(channel => ({
      channel,
      weight: channel.weight,
      priority: channel.priority,
    }));
  }

  /**
   * 解析 ai_route.channels JSON 为渠道池条目
   */
  private parseRouteChannels(raw?: string): {
    channelId: number;
    weight?: number;
    priority?: number;
    enabled?: boolean;
  }[] {
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr
        .map(e => ({
          channelId: Number(e?.channelId),
          weight: typeof e?.weight === 'number' ? e.weight : undefined,
          priority: typeof e?.priority === 'number' ? e.priority : undefined,
          enabled: e?.enabled === false ? false : true,
        }))
        .filter(e => Number.isFinite(e.channelId) && e.channelId > 0);
    } catch (err) {
      return [];
    }
  }

  /**
   * 按策略对候选排序
   */
  private async order(
    items: AiRouteCandidate[],
    strategy: AiRouteStrategy
  ): Promise<AiRouteCandidate[]> {
    switch (strategy) {
      case 'weighted':
        return orderByWeighted(items);
      case 'fastest': {
        const latencyMap: Record<number, number> = {};
        await Promise.all(
          items.map(async cand => {
            const v = await this.getLatency(cand.channel.id);
            if (typeof v === 'number') latencyMap[cand.channel.id] = v;
          })
        );
        return orderByFastest(items, latencyMap);
      }
      case 'random':
        return orderByRandom(items);
      case 'priority':
      default:
        return orderByPriority(items);
    }
  }
}
