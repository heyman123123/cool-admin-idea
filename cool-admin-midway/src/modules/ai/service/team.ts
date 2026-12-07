import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { AiTeamEntity } from '../entity/team';
import { BaseSysUserEntity } from '../../base/entity/sys/user';
import { AiUsageService } from './usage';

/**
 * AI 团队管理服务
 *
 * 标准 CRUD 继承 BaseService；分页带负责人姓名并按数据权限过滤：
 * 超管/接入管理员=全量；团队负责人=自己负责的团队；普通成员=自己所在团队。
 */
@Provide()
export class AiTeamService extends BaseService {
  @InjectEntityModel(AiTeamEntity)
  teamEntity: Repository<AiTeamEntity>;

  @Inject()
  usageService: AiUsageService;

  /**
   * 分页：关联负责人姓名 + 数据权限
   */
  async page(query: any): Promise<any> {
    const q = query || {};
    const qb = this.teamEntity
      .createQueryBuilder('a')
      .leftJoin(BaseSysUserEntity, 'u', 'u.id = a.leaderUserId')
      .select('a.*')
      .addSelect('u.name', 'leaderName');
    if (q.keyWord) {
      qb.andWhere('a.name LIKE :kw', { kw: `%${q.keyWord}%` });
    }
    if (q.status !== undefined && q.status !== null && q.status !== '') {
      qb.andWhere('a.status = :status', { status: Number(q.status) });
    }
    const scope = await this.usageService.getScope();
    if (scope.type === 'team') {
      qb.andWhere('a.id IN (:...teamIds)', {
        teamIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'member') {
      qb.andWhere(
        'a.id IN (SELECT m.teamId FROM ai_member m WHERE m.id IN (:...memberIds))',
        { memberIds: scope.ids.length ? scope.ids : [-1] }
      );
    } else if (scope.type === 'none') {
      qb.andWhere('1 = 0');
    }
    const pageQuery = { ...q };
    if (!pageQuery.order || String(pageQuery.order).indexOf('.') === -1) {
      pageQuery.order = `a.${pageQuery.order || 'id'}`;
    }
    return await this.entityRenderPage(qb, pageQuery);
  }

  /**
   * 下拉列表：关联负责人姓名 + 数据权限
   */
  async list(query: any): Promise<any> {
    const q = query || {};
    const qb = this.teamEntity
      .createQueryBuilder('a')
      .leftJoin(BaseSysUserEntity, 'u', 'u.id = a.leaderUserId')
      .select('a.*')
      .addSelect('u.name', 'leaderName');
    if (q.keyWord) {
      qb.andWhere('a.name LIKE :kw', { kw: `%${q.keyWord}%` });
    }
    const scope = await this.usageService.getScope();
    if (scope.type === 'team') {
      qb.andWhere('a.id IN (:...teamIds)', {
        teamIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'member') {
      qb.andWhere(
        'a.id IN (SELECT m.teamId FROM ai_member m WHERE m.id IN (:...memberIds))',
        { memberIds: scope.ids.length ? scope.ids : [-1] }
      );
    } else if (scope.type === 'none') {
      qb.andWhere('1 = 0');
    }
    return await qb.getRawMany();
  }
}
