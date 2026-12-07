import { InjectClient, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { CachingFactory, MidwayCache } from '@midwayjs/cache-manager';

/**
 * CMS 缓存服务
 * 版本号失效策略：站点维度一个版本号，内容变更 INCR 后旧 key 自然失效。
 * Redis 不可用时全部降级为直读 DB（tryGet 返回 null，trySet 静默失败）。
 */
@Provide()
export class CmsCacheService extends BaseService {
  @InjectClient(CachingFactory, 'default')
  midwayCache: MidwayCache;

  private versionKey(siteId: number) {
    return `cms:ver:${siteId}`;
  }

  /**
   * 读取站点内容版本号
   */
  async getVersion(siteId: number): Promise<number> {
    try {
      const v = await this.midwayCache.get(this.versionKey(siteId));
      return v ? Number(v) : 0;
    } catch (e) {
      return 0;
    }
  }

  /**
   * 版本号自增（内容变更后调用）
   */
  async bump(siteId: number): Promise<void> {
    try {
      const cur = (await this.getVersion(siteId)) || 0;
      await this.midwayCache.set(this.versionKey(siteId), cur + 1, 0);
    } catch (e) {
      // Redis 不可用，忽略；数据一致性由直读 DB 保障
    }
  }

  async tryGet<T = any>(key: string): Promise<T | null> {
    try {
      const v = await this.midwayCache.get(key);
      return v === undefined || v === null ? null : (v as T);
    } catch (e) {
      return null;
    }
  }

  async trySet(key: string, value: any, ttl = 60): Promise<void> {
    try {
      await this.midwayCache.set(key, value, ttl);
    } catch (e) {
      // 静默降级
    }
  }
}
