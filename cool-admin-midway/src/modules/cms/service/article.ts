import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { In, Repository } from 'typeorm';
import { CmsArticleEntity } from '../entity/article';
import { CmsArticleLangEntity } from '../entity/article_lang';
import { CmsArticleSiteEntity } from '../entity/article_site';
import { CmsArticleVersionEntity } from '../entity/article_version';
import { CmsChannelEntity } from '../entity/channel';
import { CmsChannelLangEntity } from '../entity/channel_lang';
import { CmsSiteService } from './site';
import { CmsCacheService } from './cache';
import { sanitizeDeep, sanitizeHtml } from '../util/xss';
import { upsertLangs } from '../util/lang-upsert';

/** 状态常量 */
export const CMS_ARTICLE_STATUS = {
  DRAFT: 0,
  PENDING: 1,
  PUBLISHED: 2,
  OFFLINE: 3,
  REJECTED: 4,
  SCHEDULED_PUBLISH: 5,
  SCHEDULED_OFFLINE: 6,
};

/** 状态流转表 */
const TRANSITIONS: Record<
  string,
  { from: number[]; to: number; label: string }
> = {
  submit: { from: [0, 4], to: 1, label: '提交审核' },
  approve: { from: [1], to: 2, label: '审核通过并发布' },
  reject: { from: [1], to: 4, label: '驳回' },
  publish: { from: [0, 3], to: 2, label: '直接发布' },
  offline: { from: [2, 6], to: 3, label: '下线' },
  republish: { from: [3], to: 2, label: '重新发布' },
  schedulePublish: { from: [0, 1, 4], to: 5, label: '定时发布' },
  scheduleOffline: { from: [2], to: 6, label: '定时下线' },
  cancelSchedule: { from: [5, 6], to: -1, label: '取消定时' },
  backToDraft: { from: [1, 4], to: 0, label: '退回草稿' },
};

/** slug 合法字符 */
const SLUG_RE = /^[a-z0-9-]{1,120}$/;

/**
 * CMS 文章服务（主表结构 + 多语言翻译 + 状态机 + 分发 + 版本）
 */
@Provide()
export class CmsArticleService extends BaseService {
  @InjectEntityModel(CmsArticleEntity)
  articleEntity: Repository<CmsArticleEntity>;

  @InjectEntityModel(CmsArticleLangEntity)
  articleLangEntity: Repository<CmsArticleLangEntity>;

  @InjectEntityModel(CmsArticleSiteEntity)
  articleSiteEntity: Repository<CmsArticleSiteEntity>;

  @InjectEntityModel(CmsArticleVersionEntity)
  articleVersionEntity: Repository<CmsArticleVersionEntity>;

  @InjectEntityModel(CmsChannelEntity)
  channelEntity: Repository<CmsChannelEntity>;

  @InjectEntityModel(CmsChannelLangEntity)
  channelLangEntity: Repository<CmsChannelLangEntity>;

  @Inject()
  siteService: CmsSiteService;

  @Inject()
  cacheService: CmsCacheService;

  /**
   * 保存文章（主表 + 各语言翻译分别 upsert，语言互不覆盖）
   */
  async saveWithLangs(data: any, ctx: any): Promise<number> {
    const article = (data && data.article) || {};
    const langs = (data && data.langs) || null;
    const siteId = Number(article.siteId || (ctx && ctx.cmsSiteId));
    if (!siteId) {
      throw new CoolCommException('缺少站点信息');
    }
    await this.siteService.assertSiteAccess(ctx, siteId);

    const {
      id,
      createTime,
      updateTime,
      tenantId,
      siteId: _ignored,
      ...rest
    } = article;
    const payload: any = { ...rest, siteId };
    if (!id) {
      payload.status = CMS_ARTICLE_STATUS.DRAFT;
    }

    let articleId: number;
    if (id) {
      const exist = await this.articleEntity.findOne({ where: { id } });
      if (!exist) {
        throw new CoolCommException('文章不存在');
      }
      await this.articleEntity.update(id, payload);
      articleId = Number(id);
    } else {
      const saved = await this.articleEntity.save(payload);
      articleId = Number(saved.id);
    }

    // 先校验 slug：同站点 + 同语言下不允许重复，否则详情路由会随机命中
    await this.assertLangSlugs(siteId, articleId, langs);

    await upsertLangs(
      this.articleLangEntity,
      { articleId },
      langs,
      (owner, lang, v) => ({
        articleId: owner.articleId,
        siteId,
        lang,
        title: v.title,
        subtitle: v.subtitle,
        slug: v.slug ? String(v.slug).trim().toLowerCase() : v.slug,
        summary: v.summary,
        content:
          v.contentFormat === 'HTML' || !v.contentFormat
            ? sanitizeHtml(v.content)
            : v.content,
        contentFormat: v.contentFormat || 'HTML',
        extra: sanitizeDeep(v.extra ?? null),
        tags: v.tags ?? null,
        seo: v.seo ?? null,
      })
    );
    await this.cacheService.bump(siteId);
    return articleId;
  }

  /**
   * 校验各语言 slug 的格式与唯一性（同站点 + 同语言）
   */
  private async assertLangSlugs(
    siteId: number,
    articleId: number,
    langs: Record<string, any> | null
  ): Promise<void> {
    if (!langs || typeof langs !== 'object') {
      return;
    }
    for (const lang of Object.keys(langs)) {
      const raw = langs[lang] && langs[lang].slug;
      if (!raw) continue;
      const slug = String(raw).trim().toLowerCase();
      if (!SLUG_RE.test(slug)) {
        throw new CoolCommException(
          `语言 ${lang} 的 URL 别名「${slug}」不合法，仅支持小写字母、数字与短横线（≤120 字符）`
        );
      }
      const exist = await this.articleLangEntity.findOne({
        where: { siteId, lang, slug },
      });
      if (exist && Number(exist.articleId) !== Number(articleId)) {
        throw new CoolCommException(
          `语言 ${lang} 的 URL 别名「${slug}」已被文章 #${exist.articleId} 占用`
        );
      }
    }
  }

  /**
   * 文章详情（含各语言翻译）
   */
  async detail(id: number, ctx: any): Promise<any> {
    const article = await this.articleEntity.findOne({ where: { id } });
    if (!article) {
      throw new CoolCommException('文章不存在');
    }
    await this.siteService.assertSiteAccess(ctx, article.siteId);
    const langs = await this.articleLangEntity.find({
      where: { articleId: id },
    });
    const sites = await this.articleSiteEntity.find({
      where: { articleId: id },
    });
    return { article, langs, sites };
  }

  /**
   * 分页（多语言标题回退 + 站点数据权限）
   * 覆盖基类 page，使用 QueryBuilder 精确绑定参数（避免框架 join :lang 参数错位）
   */
  async page(query: any, option?: any, connectionName?: string): Promise<any> {
    const ctx = this.baseCtx;
    const lang = (query && query.lang) || 'zh-cn';
    const pageNo = Number((query && query.page) || 1);
    const size = Number((query && query.size) || 10);
    const { channelId, status, isTop, isRecommend, keyWord } = query || {};

    const qb = this.articleEntity
      .createQueryBuilder('a')
      .leftJoin(
        CmsArticleLangEntity,
        'b',
        'b.articleId = a.id AND b.lang = :lang',
        { lang }
      )
      .leftJoin(
        CmsChannelLangEntity,
        'c',
        'c.channelId = a.channelId AND c.lang = :lang',
        { lang }
      )
      // 同 open.ts：分页不能用原始 select，否则 distinct 子查询报 a_id 未知
      .addSelect('b.title', 'b_title')
      .addSelect('b.summary', 'b_summary')
      .addSelect('c.name', 'c_name');

    await this.siteService.applySitePermission(qb, ctx, 'a');

    if (query && query.siteId) {
      qb.andWhere('a.siteId = :querySiteId', {
        querySiteId: Number(query.siteId),
      });
    }

    if (channelId !== undefined && channelId !== '' && channelId !== null) {
      qb.andWhere('a.channelId = :channelId', { channelId: Number(channelId) });
    }
    if (status !== undefined && status !== '' && status !== null) {
      qb.andWhere('a.status = :status', { status: Number(status) });
    }
    if (isTop !== undefined && isTop !== '' && isTop !== null) {
      qb.andWhere('a.isTop = :isTop', { isTop: Number(isTop) });
    }
    if (
      isRecommend !== undefined &&
      isRecommend !== '' &&
      isRecommend !== null
    ) {
      qb.andWhere('a.isRecommend = :isRecommend', {
        isRecommend: Number(isRecommend),
      });
    }
    if (keyWord) {
      qb.andWhere('(b.title LIKE :kw OR b.summary LIKE :kw)', {
        kw: `%${keyWord}%`,
      });
    }

    qb.orderBy('a.isTop', 'DESC')
      .addOrderBy('a.orderNum', 'ASC')
      .addOrderBy('a.publishedAt', 'DESC')
      .addOrderBy('a.id', 'DESC');

    const total = await qb.getCount();
    // 两个 leftJoin 都是 1:1，offset/limit 不会产生重复行，也避开 distinct 子查询
    qb.offset((pageNo - 1) * size).limit(size);
    const { entities, raw } = await qb.getRawAndEntities();
    const list = entities.map((e, i) => ({
      ...e,
      title: raw[i] ? raw[i].b_title : null,
      summary: raw[i] ? raw[i].b_summary : null,
      channelName: raw[i] ? raw[i].c_name : null,
    }));
    return { list, pagination: { page: pageNo, size, total } };
  }

  /**
   * 状态流转（校验 + 同事务写版本快照 + 缓存失效）
   */
  async transition(
    id: number,
    action: string,
    payload: any,
    ctx: any
  ): Promise<any> {
    const rule = TRANSITIONS[action];
    if (!rule) {
      throw new CoolCommException(`未知动作：${action}`);
    }
    const article = await this.articleEntity.findOne({ where: { id } });
    if (!article) {
      throw new CoolCommException('文章不存在');
    }
    await this.siteService.assertSiteAccess(ctx, article.siteId);
    if (!rule.from.includes(article.status)) {
      throw new CoolCommException(
        `当前状态（${article.status}）不允许执行「${rule.label}」`
      );
    }

    const now = new Date();
    const updateData: any = { status: rule.to };
    switch (action) {
      case 'approve':
      case 'publish':
      case 'republish':
        updateData.status = CMS_ARTICLE_STATUS.PUBLISHED;
        updateData.publishedAt = now;
        if (payload && payload.reviewRemark !== undefined) {
          updateData.reviewRemark = payload.reviewRemark;
        }
        break;
      case 'reject':
        updateData.reviewRemark = payload ? payload.reviewRemark : '';
        break;
      case 'offline':
        updateData.offlineAt = now;
        break;
      case 'schedulePublish':
        updateData.scheduledPublishAt =
          payload && payload.scheduledPublishAt
            ? new Date(payload.scheduledPublishAt)
            : now;
        break;
      case 'scheduleOffline':
        updateData.scheduledOfflineAt =
          payload && payload.scheduledOfflineAt
            ? new Date(payload.scheduledOfflineAt)
            : now;
        break;
      case 'cancelSchedule':
        if (article.status === CMS_ARTICLE_STATUS.SCHEDULED_PUBLISH) {
          updateData.status = CMS_ARTICLE_STATUS.DRAFT;
          updateData.scheduledPublishAt = null;
        } else {
          updateData.status = CMS_ARTICLE_STATUS.PUBLISHED;
          updateData.scheduledOfflineAt = null;
        }
        break;
      default:
        break;
    }

    await this.articleEntity.manager.transaction(async manager => {
      await manager.update(CmsArticleEntity, id, updateData);
      const langs = await manager.find(CmsArticleLangEntity, {
        where: { articleId: id },
      });
      const current = await manager.findOne(CmsArticleEntity, {
        where: { id },
      });
      const count = await manager.count(CmsArticleVersionEntity, {
        where: { articleId: id },
      });
      const versionRow = manager.create(CmsArticleVersionEntity, {
        articleId: id,
        version: count + 1,
        snapshot: { article: current, langs },
        action,
        operatorId: ctx && ctx.admin ? ctx.admin.userId : null,
        remark: payload ? payload.remark : null,
      });
      await manager.save(versionRow);
    });

    await this.cacheService.bump(article.siteId);
    return { status: updateData.status };
  }

  /**
   * 审核工作台-待审队列
   * 与 page() 的差别：默认只看「待审核」，并限制单页上限，供批量维度使用。
   */
  async reviewQueue(query: any): Promise<any> {
    const q: any = { ...(query || {}) };
    if (q.status === undefined || q.status === '' || q.status === null) {
      q.status = CMS_ARTICLE_STATUS.PENDING;
    }
    q.page = Math.max(1, Number(q.page) || 1);
    q.size = Math.min(100, Math.max(1, Number(q.size) || 20));
    return this.page(q);
  }

  /**
   * 各状态文章数（工作台 tab 角标）
   */
  async reviewStats(): Promise<{
    total: Record<number, number>;
    bySite: { siteId: number; siteName: string; counts: Record<number, number> }[];
  }> {
    const qb = this.articleEntity
      .createQueryBuilder('a')
      .select('a.status', 'status')
      .addSelect('COUNT(1)', 'count')
      .groupBy('a.status');
    await this.siteService.applySitePermission(qb, this.baseCtx, 'a');
    const rows = await qb.getRawMany();
    const map: Record<number, number> = {};
    rows.forEach(row => {
      map[Number(row.status)] = Number(row.count);
    });

    // 按站点分组的待审/已发布分布，用于工作台顶部的站点概览
    const siteQb = this.articleEntity
      .createQueryBuilder('a')
      .select('a.siteId', 'siteId')
      .addSelect('a.status', 'status')
      .addSelect('COUNT(1)', 'count')
      .groupBy('a.siteId')
      .addGroupBy('a.status');
    await this.siteService.applySitePermission(siteQb, this.baseCtx, 'a');
    const siteRows = await siteQb.getRawMany();

    const siteIds = [...new Set(siteRows.map(r => Number(r.siteId)).filter(Boolean))];
    const sites = siteIds.length
      ? await this.articleEntity.manager
          .createQueryBuilder()
          .select('s.id', 'id')
          .addSelect('s.name', 'name')
          .from('cms_site', 's')
          .where('s.id IN (:...siteIds)', { siteIds })
          .getRawMany()
      : [];
    const nameMap: Record<number, string> = {};
    sites.forEach(s => (nameMap[Number(s.id)] = s.name));

    const bySiteMap: Record<number, Record<number, number>> = {};
    siteRows.forEach(r => {
      const sid = Number(r.siteId);
      bySiteMap[sid] = bySiteMap[sid] || {};
      bySiteMap[sid][Number(r.status)] = Number(r.count);
    });
    const bySite = Object.keys(bySiteMap)
      .map(sid => ({
        siteId: Number(sid),
        siteName: nameMap[Number(sid)] || `站点#${sid}`,
        counts: bySiteMap[Number(sid)],
      }))
      .sort((a, b) => b.siteId - a.siteId);

    return { total: map, bySite };
  }

  /**
   * 批量审核：逐条走状态机，单条失败不影响其它条，返回逐条结果供前端提示。
   * 不在这里手写 update，避免绕开版本快照与缓存失效。
   */
  async batchReview(
    ids: number[],
    action: string,
    payload: any,
    ctx: any
  ): Promise<any> {
    const list = (ids || []).map(id => Number(id)).filter(id => !!id);
    if (!list.length) {
      throw new CoolCommException('请选择要处理的文章');
    }
    // 审核备注既可能是 reviewRemark（审核场景），也可能是 remark（通用），版本快照里统一记 remark
    const body = {
      ...(payload || {}),
      remark: (payload && (payload.remark ?? payload.reviewRemark)) || null,
    };
    const failed: { id: number; message: string }[] = [];
    let success = 0;
    for (const id of list) {
      try {
        await this.transition(id, action, body, ctx);
        success += 1;
      } catch (e: any) {
        failed.push({ id, message: e && e.message ? e.message : String(e) });
      }
    }
    return { total: list.length, success, failed };
  }

  /**
   * 版本列表
   */
  async versions(id: number, ctx: any): Promise<any[]> {
    const article = await this.articleEntity.findOne({ where: { id } });
    if (!article) {
      throw new CoolCommException('文章不存在');
    }
    await this.siteService.assertSiteAccess(ctx, article.siteId);
    return this.articleVersionEntity.find({
      where: { articleId: id },
      order: { version: 'DESC' },
    });
  }

  /**
   * 回滚到指定版本
   */
  async rollback(id: number, versionId: number, ctx: any): Promise<void> {
    const article = await this.articleEntity.findOne({ where: { id } });
    if (!article) {
      throw new CoolCommException('文章不存在');
    }
    await this.siteService.assertSiteAccess(ctx, article.siteId);
    const versionRow = await this.articleVersionEntity.findOne({
      where: { id: versionId, articleId: id },
    });
    if (!versionRow || !versionRow.snapshot) {
      throw new CoolCommException('版本不存在');
    }
    const snap = versionRow.snapshot;
    const snapArticle = snap.article || {};
    const snapLangs = snap.langs || [];

    await this.articleEntity.manager.transaction(async manager => {
      const fields: any = {};
      for (const key of [
        'channelId',
        'modelId',
        'cover',
        'author',
        'source',
        'sourceUrl',
        'isTop',
        'isRecommend',
        'orderNum',
        'remark',
      ]) {
        if (snapArticle[key] !== undefined) {
          fields[key] = snapArticle[key];
        }
      }
      if (Object.keys(fields).length) {
        await manager.update(CmsArticleEntity, id, fields);
      }
      for (const l of snapLangs) {
        const row = await manager.findOne(CmsArticleLangEntity, {
          where: { articleId: id, lang: l.lang },
        });
        const data = {
          articleId: id,
          siteId: article.siteId,
          lang: l.lang,
          title: l.title,
          subtitle: l.subtitle,
          slug: l.slug,
          summary: l.summary,
          content: l.content,
          contentFormat: l.contentFormat,
          extra: l.extra,
          tags: l.tags,
          seo: l.seo,
        };
        if (row) {
          await manager.update(CmsArticleLangEntity, row.id, data);
        } else {
          await manager.save(manager.create(CmsArticleLangEntity, data));
        }
      }
    });
    await this.cacheService.bump(article.siteId);
  }

  /**
   * 分发到其他站点（快照隔离，各站独立状态）
   */
  async distribute(
    id: number,
    siteIds: number[],
    ctx: any,
    channelId?: number
  ): Promise<void> {
    const article = await this.articleEntity.findOne({ where: { id } });
    if (!article) {
      throw new CoolCommException('文章不存在');
    }
    await this.siteService.assertSiteAccess(ctx, article.siteId);
    if (!Array.isArray(siteIds) || !siteIds.length) {
      throw new CoolCommException('请选择至少一个目标站点');
    }
    for (const raw of siteIds) {
      const siteId = Number(raw);
      await this.siteService.assertSiteAccess(ctx, siteId);
      const row = await this.articleSiteEntity.findOne({
        where: { articleId: id, siteId },
      });
      const data: any = {
        articleId: id,
        siteId,
        channelId: channelId ?? null,
        status:
          article.status === CMS_ARTICLE_STATUS.PUBLISHED
            ? CMS_ARTICLE_STATUS.PUBLISHED
            : CMS_ARTICLE_STATUS.DRAFT,
        publishedAt:
          article.status === CMS_ARTICLE_STATUS.PUBLISHED
            ? article.publishedAt || new Date()
            : null,
      };
      if (row) {
        await this.articleSiteEntity.update(row.id, data);
      } else {
        await this.articleSiteEntity.save(data);
      }
      await this.cacheService.bump(siteId);
    }
  }

  /**
   * 删除文章：主表软删除 + 翻译/分发/版本清理
   */
  async delete(ids: any): Promise<void> {
    const list = Array.isArray(ids) ? ids : [ids];
    await super.delete(list);
    await this.articleLangEntity.delete({ articleId: In(list as number[]) });
    await this.articleSiteEntity.delete({ articleId: In(list as number[]) });
    await this.articleVersionEntity.delete({
      articleId: In(list as number[]),
    });
  }
}
