import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CmsSiteUserEntity } from '../entity/site_user';
import { CmsSiteService } from './site';

/**
 * CMS 站点用户授权服务
 */
@Provide()
export class CmsSiteUserService extends BaseService {
  @InjectEntityModel(CmsSiteUserEntity)
  siteUserEntity: Repository<CmsSiteUserEntity>;

  @Inject()
  siteService: CmsSiteService;

  /**
   * 批量授权/覆盖某站点的用户
   */
  async assign(siteId: number, users: any[], ctx: any): Promise<void> {
    const sid = Number(siteId);
    if (!sid) {
      throw new CoolCommException('缺少站点信息');
    }
    await this.siteService.assertSiteAccess(ctx, sid);
    await this.siteUserEntity.delete({ siteId: sid });
    for (const u of users || []) {
      const userId = Number(u.userId);
      if (!userId) {
        continue;
      }
      await this.siteUserEntity.save({
        siteId: sid,
        userId,
        role: u.role || 'editor',
      });
    }
  }

  /**
   * 某站点的授权用户
   */
  async users(siteId: number, ctx: any): Promise<CmsSiteUserEntity[]> {
    const sid = Number(siteId);
    await this.siteService.assertSiteAccess(ctx, sid);
    return this.siteUserEntity.find({ where: { siteId: sid } });
  }
}
