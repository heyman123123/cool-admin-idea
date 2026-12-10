import { Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CmsSiteEntity } from '../entity/site';
import { CmsSiteUserEntity } from '../entity/site_user';
import { CmsSiteLangEntity } from '../entity/site_lang';

/**
 * 解析后的站点上下文
 */
export interface SiteContext {
  /** 是否超管 */
  isSuper: boolean;
  /** 当前站点ID，null 表示聚合（全部授权站点） */
  siteId: number | null;
  /** 授权站点集合，ALL 表示超管全部 */
  siteIds: number[] | 'ALL';
}

/**
 * CMS 站点服务：站点解析 + 数据权限（唯一权限来源）
 */
@Provide()
export class CmsSiteService extends BaseService {
  @InjectEntityModel(CmsSiteEntity)
  siteEntity: Repository<CmsSiteEntity>;

  @InjectEntityModel(CmsSiteUserEntity)
  siteUserEntity: Repository<CmsSiteUserEntity>;

  @InjectEntityModel(CmsSiteLangEntity)
  siteLangEntity: Repository<CmsSiteLangEntity>;

  /**
   * 是否超管
   */
  isSuperAdmin(ctx: any): boolean {
    return !!ctx && !!ctx.admin && ctx.admin.username === 'admin';
  }

  /**
   * 获取用户授权站点ID集合
   */
  async getAuthorizedSiteIds(userId: number): Promise<number[] | 'ALL'> {
    if (!userId) {
      return [];
    }
    const rows = await this.siteUserEntity.find({ where: { userId } });
    return [...new Set(rows.map(r => Number(r.siteId)))];
  }

  /**
   * 解析当前请求的站点上下文（含越权校验）
   */
  async resolveSiteContext(ctx: any): Promise<SiteContext> {
    const admin = (ctx && ctx.admin) || {};
    const isSuper = admin.username === 'admin';

    let siteIds: number[] | 'ALL' = 'ALL';
    if (!isSuper) {
      siteIds = await this.getAuthorizedSiteIds(admin.userId);
    }

    // 请求头指定的站点
    let siteId: number | null = null;
    const rawHeader = ctx && ctx.get ? ctx.get('x-cms-site-id') : undefined;
    if (rawHeader !== undefined && rawHeader !== null && rawHeader !== '') {
      const parsed = parseInt(String(rawHeader), 10);
      siteId = isNaN(parsed) ? null : parsed;
    }

    if (siteId !== null) {
      if (!isSuper && !(siteIds as number[]).includes(siteId)) {
        if (ctx) {
          ctx.status = 403;
        }
        throw new CoolCommException('无权访问该站点内容', 403);
      }
    } else if (!isSuper && Array.isArray(siteIds) && siteIds.length === 1) {
      // 仅一个授权站点时默认取之
      siteId = siteIds[0];
    }

    // 挂到 ctx，供 insertParam 等复用
    if (ctx) {
      ctx.cmsSiteId = siteId;
      ctx.cmsSiteIds = siteIds;
    }

    return { isSuper, siteId, siteIds };
  }

  /**
   * 生成 pageQueryOp.where 元组（主表别名 a）
   */
  async siteWhere(ctx: any): Promise<any[]> {
    const { isSuper, siteId, siteIds } = await this.resolveSiteContext(ctx);
    if (isSuper) {
      return [];
    }
    if (siteId !== null) {
      return [['a.siteId = :cmsSiteId', { cmsSiteId: siteId }, true]];
    }
    if (Array.isArray(siteIds)) {
      return [
        [
          'a.siteId IN (:...cmsSiteIds)',
          { cmsSiteIds: siteIds.length ? siteIds : [-1] },
          true,
        ],
      ];
    }
    return [];
  }

  /**
   * 给自定义 QueryBuilder 追加站点权限（防御式双保险）
   */
  async applySitePermission(qb: any, ctx: any, alias = 'a'): Promise<any> {
    const { isSuper, siteId, siteIds } = await this.resolveSiteContext(ctx);
    if (isSuper) {
      return qb;
    }
    if (siteId !== null) {
      return qb.andWhere(`${alias}.siteId = :cmsSiteId`, {
        cmsSiteId: siteId,
      });
    }
    if (Array.isArray(siteIds)) {
      return qb.andWhere(`${alias}.siteId IN (:...cmsSiteIds)`, {
        cmsSiteIds: siteIds.length ? siteIds : [-1],
      });
    }
    return qb;
  }

  /**
   * 读取站点多语言信息，返回 { lang: {name,title,keywords,description} }
   */
  async getSiteNames(siteId: number): Promise<Record<string, any>> {
    const rows = await this.siteLangEntity.find({
      where: { siteId: Number(siteId) },
    });
    const map: Record<string, any> = {};
    for (const row of rows) {
      map[row.lang] = {
        name: row.name || '',
        title: row.title || '',
        keywords: row.keywords || '',
        description: row.description || '',
      };
    }
    return map;
  }

  /**
   * 保存站点多语言信息（整表覆盖该站点，按 lang 幂等）
   */
  async saveSiteNames(
    ctx: any,
    siteId: number,
    names: Record<string, any>
  ): Promise<Record<string, any>> {
    await this.assertSiteAccess(ctx, siteId);
    const site = await this.siteEntity.findOne({ where: { id: Number(siteId) } });
    if (!site) {
      throw new CoolCommException('站点不存在');
    }
    const enabled: string[] = Array.isArray(site.langs) && site.langs.length
      ? site.langs
      : [site.defaultLang].filter(Boolean);
    const entries = Object.entries(names || {}).filter(([lang]) => !!lang);
    await this.siteLangEntity.delete({ siteId: Number(siteId) });
    const rows = entries
      .map(([lang, v]: any) => ({
        siteId: Number(siteId),
        lang,
        name: v && v.name ? String(v.name) : null,
        title: v && v.title ? String(v.title) : null,
        keywords: v && v.keywords ? String(v.keywords) : null,
        description: v && v.description ? String(v.description) : null,
      }))
      // 只保留站点已启用的语言，避免脏数据
      .filter(r => enabled.includes(r.lang));
    if (rows.length) {
      await this.siteLangEntity.insert(rows as any);
    }
    return this.getSiteNames(siteId);
  }

  /**
   * 校验目标站点是否可访问，否则 403
   */
  async assertSiteAccess(ctx: any, siteId: number): Promise<void> {
    const { isSuper, siteIds } = await this.resolveSiteContext(ctx);
    if (isSuper) {
      return;
    }
    if (!Array.isArray(siteIds) || !siteIds.includes(Number(siteId))) {
      if (ctx) {
        ctx.status = 403;
      }
      throw new CoolCommException('无权访问该站点内容', 403);
    }
  }
}

/**
 * 纯函数：从已被 CmsSiteMiddleware 解析过的 ctx 生成 pageQueryOp.where 元组。
 * pageQueryOp.where 由框架以 `option.where(this.baseCtx, this.baseApp)` 调用，
 * this 并非服务实例，无法注入 CmsSiteService，故此处直接读取中间件写入的
 * ctx.cmsSiteIds / ctx.cmsSiteId（权限判定唯一来源仍是 CmsSiteService.resolveSiteContext）。
 */
export function buildSiteWhereFromCtx(ctx: any, alias = 'a'): any[] {
  if (!ctx) {
    return [];
  }
  const siteIds = ctx.cmsSiteIds;
  const siteId = ctx.cmsSiteId;
  if (!siteIds || siteIds === 'ALL') {
    return [];
  }
  if (siteId !== null && siteId !== undefined) {
    return [[`${alias}.siteId = :cmsSiteId`, { cmsSiteId: siteId }, true]];
  }
  if (Array.isArray(siteIds)) {
    return [
      [
        `${alias}.siteId IN (:...cmsSiteIds)`,
        { cmsSiteIds: siteIds.length ? siteIds : [-1] },
        true,
      ],
    ];
  }
  return [];
}
