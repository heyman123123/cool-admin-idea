import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { AiMemberEntity } from '../entity/member';
import { AiTeamEntity } from '../entity/team';
import { AiUsageService } from './usage';

/**
 * AI 团队成员管理服务
 *
 * 标准 CRUD 继承 BaseService；分页关联团队名、邮箱脱敏，并按数据权限过滤：
 * 团队负责人=本团队成员；普通成员=仅本人。
 */
@Provide()
export class AiMemberService extends BaseService {
  @InjectEntityModel(AiMemberEntity)
  memberEntity: Repository<AiMemberEntity>;

  @Inject()
  usageService: AiUsageService;

  /**
   * 邮箱脱敏：保留首字符与域名，如 a***@corp.com
   */
  private maskEmail(email: string): string {
    if (!email || typeof email !== 'string') {
      return email;
    }
    const at = email.indexOf('@');
    if (at <= 0) {
      return email.length <= 1 ? '***' : `${email.slice(0, 1)}***`;
    }
    const local = email.slice(0, at);
    const domain = email.slice(at);
    const keep = local.length <= 1 ? local : local.slice(0, 1);
    return `${keep}***${domain}`;
  }

  /**
   * 分页：关联团队名 + 邮箱脱敏 + 数据权限
   */
  async page(query: any): Promise<any> {
    const q = query || {};
    const qb = this.memberEntity
      .createQueryBuilder('a')
      .leftJoin(AiTeamEntity, 't', 't.id = a.teamId')
      .select('a.*')
      .addSelect('t.name', 'teamName');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.email LIKE :kw)', {
        kw: `%${q.keyWord}%`,
      });
    }
    if (q.teamId !== undefined && q.teamId !== null && q.teamId !== '') {
      qb.andWhere('a.teamId = :teamId', { teamId: Number(q.teamId) });
    }
    if (q.status !== undefined && q.status !== null && q.status !== '') {
      qb.andWhere('a.status = :status', { status: Number(q.status) });
    }
    const scope = await this.usageService.getScope();
    if (scope.type === 'team') {
      qb.andWhere('a.teamId IN (:...teamIds)', {
        teamIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'member') {
      qb.andWhere('a.id IN (:...memberIds)', {
        memberIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'none') {
      qb.andWhere('1 = 0');
    }
    const pageQuery = { ...q };
    if (!pageQuery.order || String(pageQuery.order).indexOf('.') === -1) {
      pageQuery.order = `a.${pageQuery.order || 'id'}`;
    }
    const res = await this.entityRenderPage(qb, pageQuery);
    (res.list || []).forEach((row: any) => {
      if (row.email) {
        row.email = this.maskEmail(row.email);
      }
    });
    return res;
  }

  /**
   * 下拉列表：邮箱脱敏 + 数据权限
   */
  async list(query: any): Promise<any> {
    const q = query || {};
    const qb = this.memberEntity
      .createQueryBuilder('a')
      .leftJoin(AiTeamEntity, 't', 't.id = a.teamId')
      .select('a.*')
      .addSelect('t.name', 'teamName');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.email LIKE :kw)', {
        kw: `%${q.keyWord}%`,
      });
    }
    if (q.teamId !== undefined && q.teamId !== null && q.teamId !== '') {
      qb.andWhere('a.teamId = :teamId', { teamId: Number(q.teamId) });
    }
    const scope = await this.usageService.getScope();
    if (scope.type === 'team') {
      qb.andWhere('a.teamId IN (:...teamIds)', {
        teamIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'member') {
      qb.andWhere('a.id IN (:...memberIds)', {
        memberIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'none') {
      qb.andWhere('1 = 0');
    }
    const rows = await qb.getRawMany();
    (rows || []).forEach((row: any) => {
      if (row.email) {
        row.email = this.maskEmail(row.email);
      }
    });
    return rows;
  }

  /**
   * 详情：邮箱脱敏
   */
  async info(id: any, infoIgnoreProperty?: string[]): Promise<any> {
    const row = await super.info(id, infoIgnoreProperty);
    if (row && row.email) {
      row.email = this.maskEmail(row.email);
    }
    return row;
  }
}
