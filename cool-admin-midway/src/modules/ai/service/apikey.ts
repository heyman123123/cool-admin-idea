import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { AiApiKeyEntity } from '../entity/apikey';
import { AiTeamEntity } from '../entity/team';
import { AiMemberEntity } from '../entity/member';
import { AiKeyService } from './key';
import { AiUsageService } from './usage';

/**
 * 平台 Key 管理服务
 *
 * 标准 CRUD 继承 BaseService；生成/重置/停用统一委托 AiKeyService（单一密钥实现点，AG-3）。
 * 分页关联团队/成员名、剔除 keyHash（库内只存 hash，密文永不回显），并按数据权限过滤。
 */
@Provide()
export class AiApiKeyService extends BaseService {
  @InjectEntityModel(AiApiKeyEntity)
  apiKeyEntity: Repository<AiApiKeyEntity>;

  @Inject()
  keyService: AiKeyService;

  @Inject()
  usageService: AiUsageService;

  /**
   * 新建平台 Key（明文仅本次响应返回一次）
   */
  async create(dto: any): Promise<{ id: number; plainKey: string }> {
    return await this.keyService.create(dto);
  }

  /**
   * 重置平台 Key
   */
  async regenerate(id: number): Promise<{ plainKey: string }> {
    return await this.keyService.regenerate(Number(id));
  }

  /**
   * 启用/停用平台 Key
   */
  async setStatus(id: number, status: number): Promise<void> {
    const st = Number(status);
    if (st !== 0 && st !== 1) {
      throw new CoolCommException('状态仅支持 0(停用)/1(启用)');
    }
    await this.keyService.setStatus(Number(id), st);
  }

  /**
   * 分页：关联团队/成员名 + 数据权限 + 剔除 keyHash
   */
  async page(query: any): Promise<any> {
    const q = query || {};
    const qb = this.apiKeyEntity
      .createQueryBuilder('a')
      .leftJoin(AiTeamEntity, 't', 't.id = a.teamId')
      .leftJoin(AiMemberEntity, 'm', 'm.id = a.memberId')
      .select('a.*')
      .addSelect('t.name', 'teamName')
      .addSelect('m.name', 'memberName');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.keyPrefix LIKE :kw)', {
        kw: `%${q.keyWord}%`,
      });
    }
    const eqFields = ['teamId', 'memberId', 'status'];
    for (const f of eqFields) {
      if (q[f] !== undefined && q[f] !== null && q[f] !== '') {
        qb.andWhere(`a.${f} = :${f}`, { [f]: Number(q[f]) });
      }
    }
    const scope = await this.usageService.getScope();
    this.usageService.applyScopeToQueryBuilder(qb, scope);
    const pageQuery = { ...q };
    if (!pageQuery.order || String(pageQuery.order).indexOf('.') === -1) {
      pageQuery.order = `a.${pageQuery.order || 'id'}`;
    }
    const res = await this.entityRenderPage(qb, pageQuery);
    (res.list || []).forEach((row: any) => {
      delete row.keyHash;
    });
    return res;
  }

  /**
   * 下拉列表：剔除 keyHash + 数据权限
   */
  async list(query: any): Promise<any> {
    const q = query || {};
    const qb = this.apiKeyEntity
      .createQueryBuilder('a')
      .leftJoin(AiTeamEntity, 't', 't.id = a.teamId')
      .leftJoin(AiMemberEntity, 'm', 'm.id = a.memberId')
      .select('a.*')
      .addSelect('t.name', 'teamName')
      .addSelect('m.name', 'memberName');
    if (q.keyWord) {
      qb.andWhere('(a.name LIKE :kw OR a.keyPrefix LIKE :kw)', {
        kw: `%${q.keyWord}%`,
      });
    }
    for (const f of ['teamId', 'memberId', 'status']) {
      if (q[f] !== undefined && q[f] !== null && q[f] !== '') {
        qb.andWhere(`a.${f} = :${f}`, { [f]: Number(q[f]) });
      }
    }
    const scope = await this.usageService.getScope();
    this.usageService.applyScopeToQueryBuilder(qb, scope);
    const rows = await qb.getRawMany();
    (rows || []).forEach((row: any) => {
      delete row.keyHash;
    });
    return rows;
  }
}
