import { Inject, Provide } from '@midwayjs/core';
import { InjectClient } from '@midwayjs/core';
import { CachingFactory, MidwayCache } from '@midwayjs/cache-manager';
import { CoolCommException } from '@cool-midway/core';
import { ChannelAdapter, ChannelConfig } from './base';
import { CreemAdapter } from './creem';

/** 熔断：同渠道连续失败 N 次后 TTL 秒内跳过 */
interface BreakState {
  fails: number;
  openUntil: number;
}

@Provide()
export class ChannelRegistry {
  @InjectClient(CachingFactory, 'default')
  midwayCache: MidwayCache;

  private adapters = new Map<string, ChannelAdapter>();

  constructor() {
    // 注册内置渠道
    this.register(new CreemAdapter());
  }

  register(adapter: ChannelAdapter): void {
    this.adapters.set(adapter.code, adapter);
  }

  get(code: string): ChannelAdapter {
    const a = this.adapters.get(code);
    if (!a) {
      throw new CoolCommException(`未注册的渠道适配器: ${code}`);
    }
    return a;
  }

  has(code: string): boolean {
    return this.adapters.has(code);
  }

  /**
   * 选路：在候选渠道里按权重/优先级选择可用渠道（跳过熔断打开的）。
   * candidates 应已按优先级排序。
   */
  async pick(candidates: ChannelConfig[]): Promise<ChannelConfig | null> {
    for (const c of candidates) {
      if (!this.has(c.code)) continue;
      const open = await this.isOpen(c.channelId);
      if (!open) return c;
    }
    return null;
  }

  private breakKey(channelId: number) {
    return `pay:channel:break:${channelId}`;
  }

  async isOpen(channelId: number): Promise<boolean> {
    const st = await this.midwayCache.get(this.breakKey(channelId));
    if (!st) return false;
    return (st as BreakState).openUntil > Date.now();
  }

  async recordFailure(
    channelId: number,
    threshold = 5,
    ttlSec = 60
  ): Promise<void> {
    const key = this.breakKey(channelId);
    const st: BreakState = ((await this.midwayCache.get(
      key
    )) as BreakState) || { fails: 0, openUntil: 0 };
    st.fails += 1;
    if (st.fails >= threshold) {
      st.openUntil = Date.now() + ttlSec * 1000;
      st.fails = 0;
    }
    await this.midwayCache.set(key, st, ttlSec + 5);
  }

  async recordSuccess(channelId: number): Promise<void> {
    await this.midwayCache.del(this.breakKey(channelId));
  }
}
