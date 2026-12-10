import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CmsSiteEntity } from '../entity/site';
import { CmsChannelEntity } from '../entity/channel';
import { CmsChannelLangEntity } from '../entity/channel_lang';
import { CmsArticleEntity } from '../entity/article';
import { CmsArticleLangEntity } from '../entity/article_lang';
import { CmsArticleSiteEntity } from '../entity/article_site';
import { CmsSiteLangEntity } from '../entity/site_lang';
import { CmsCacheService } from './cache';
import { mergeSeo } from './seo';
import { pickLang } from '../util/i18n';
import { CMS_ARTICLE_STATUS } from './article';
import { sanitizeHtml } from '../util/xss';
import { CmsOpenGuardService } from './guard';

/**
 * CMS 对外只读接口服务（免 token）
 * 只返回 status=2 且 publishedAt<=now 的内容，含多语言回退与缓存。
 */
@Provide()
export class CmsOpenService extends BaseService {
  @InjectEntityModel(CmsSiteEntity)
  siteEntity: Repository<CmsSiteEntity>;

  @InjectEntityModel(CmsSiteLangEntity)
  siteLangEntity: Repository<CmsSiteLangEntity>;

  @InjectEntityModel(CmsChannelEntity)
  channelEntity: Repository<CmsChannelEntity>;

  @InjectEntityModel(CmsChannelLangEntity)
  channelLangEntity: Repository<CmsChannelLangEntity>;

  @InjectEntityModel(CmsArticleEntity)
  articleEntity: Repository<CmsArticleEntity>;

  @InjectEntityModel(CmsArticleLangEntity)
  articleLangEntity: Repository<CmsArticleLangEntity>;

  @InjectEntityModel(CmsArticleSiteEntity)
  articleSiteEntity: Repository<CmsArticleSiteEntity>;

  @Inject()
  cacheService: CmsCacheService;

  @Inject()
  guardService: CmsOpenGuardService;

  @Inject()
  ctx: any;

  async securityStats() {
    return this.guardService.stats();
  }

  /**
   * 解析站点（按 code）
   */
  async getSite(code: string, lang?: string): Promise<any> {
    if (!code) {
      throw new CoolCommException('缺少站点标识');
    }
    const site = await this.siteEntity.findOne({ where: { code, status: 1 } });
    if (!site) {
      throw new CoolCommException('站点不存在或未启用');
    }
    // 站点名称按语言取，缺失则回落站点默认名称（列表里也能看到当前语言的站名）
    const useLang = lang || site.defaultLang;
    const langRows = await this.siteLangEntity.find({
      where: { siteId: site.id },
    });
    const picked = pickLang(langRows as any[], useLang, site.defaultLang, [
      'name',
      'title',
      'keywords',
      'description',
    ]);
    const langInfo = picked.row || {};
    return {
      id: site.id,
      name: langInfo.name || site.name,
      code: site.code,
      domain: site.domain,
      logo: site.logo,
      defaultLang: site.defaultLang,
      langs: site.langs || [site.defaultLang],
      theme: site.theme,
      seo: site.seo || {},
      langSeo: {
        title: langInfo.title || '',
        keywords: langInfo.keywords || '',
        description: langInfo.description || '',
      },
      _nameFallback: !langInfo.name,
    };
  }

  /**
   * 对外栏目树
   */
  async channelTree(siteCode: string, lang?: string): Promise<any> {
    const site = await this.getSite(siteCode);
    const useLang = lang || site.defaultLang;
    const version = await this.cacheService.getVersion(site.id);
    const cacheKey = `cms:open:${site.id}:${version}:tree:${useLang}`;
    const cached = await this.cacheService.tryGet(cacheKey);
    if (cached) {
      return cached;
    }

    const channels = await this.channelEntity.find({
      where: { siteId: site.id, status: 1, isShow: 1 },
      order: { orderNum: 'ASC', id: 'ASC' },
    });
    const langRows = await this.channelLangEntity.find({
      where: { siteId: site.id },
    });
    const byChannel: Record<number, any[]> = {};
    for (const row of langRows) {
      (byChannel[row.channelId] = byChannel[row.channelId] || []).push(row);
    }
    const nodes = channels.map(c => {
      const picked = pickLang(
        byChannel[c.id] || [],
        useLang,
        site.defaultLang,
        ['name', 'path']
      );
      const row: any = picked.row || {};
      return {
        id: c.id,
        parentId: c.parentId,
        code: c.code,
        type: c.type,
        orderNum: c.orderNum,
        name: row.name || null,
        path: row.path || null,
        seo: row.seo || {},
        _fallback: picked.fallback,
        children: [] as any[],
      };
    });
    const map: Record<number, any> = {};
    nodes.forEach(n => (map[n.id] = n));
    const roots: any[] = [];
    nodes.forEach(n => {
      if (n.parentId && map[n.parentId]) {
        map[n.parentId].children.push(n);
      } else {
        roots.push(n);
      }
    });

    await this.cacheService.trySet(cacheKey, roots, 60);
    return roots;
  }

  /**
   * 对外文章列表
   * 多语言回退：当前语言缺失时回退站点默认语言（不再返回空标题）。
   */
  async articleList(
    siteCode: string,
    opts: {
      lang?: string;
      channelId?: number;
      channelCode?: string;
      page?: number;
      size?: number;
    }
  ): Promise<any> {
    const site = await this.getSite(siteCode);
    const lang = opts.lang || site.defaultLang;
    const fallbackLang = site.defaultLang;
    const page = Number(opts.page || 1);
    const size = Math.min(Number(opts.size || 10), 50);

    let channelId = opts.channelId ? Number(opts.channelId) : null;
    if (!channelId && opts.channelCode) {
      const ch = await this.channelEntity.findOne({
        where: { siteId: site.id, code: opts.channelCode },
      });
      channelId = ch ? ch.id : null;
    }

    const version = await this.cacheService.getVersion(site.id);
    const cacheKey = `cms:open:${site.id}:${version}:list:${lang}:${
      channelId || 0
    }:${page}:${size}`;
    const cached = await this.cacheService.tryGet(cacheKey);
    if (cached) {
      return cached;
    }

    const now = new Date();
    const qb = this.articleEntity
      .createQueryBuilder('a')
      .leftJoin(
        CmsArticleLangEntity,
        'b',
        'b.articleId = a.id AND b.lang = :lang',
        { lang }
      )
      .leftJoin(
        CmsArticleLangEntity,
        'd',
        'd.articleId = a.id AND d.lang = :fallbackLang',
        { fallbackLang }
      )
      // 不写 select('a.*')：分页时 TypeORM 会生成 distinct 子查询，
      // 原始 select 不会把 id 映射成 a_id，导致 Unknown column 'distinctAlias.a_id'
      .addSelect('b.title', 'b_title')
      .addSelect('b.summary', 'b_summary')
      .addSelect('b.slug', 'b_slug')
      .addSelect('b.seo', 'b_seo')
      .addSelect('d.title', 'd_title')
      .addSelect('d.summary', 'd_summary')
      .addSelect('d.slug', 'd_slug')
      .addSelect('d.seo', 'd_seo')
      .where('a.status = :status', { status: CMS_ARTICLE_STATUS.PUBLISHED })
      .andWhere('a.publishedAt <= :now', { now })
      .andWhere(
        '(a.siteId = :siteId OR EXISTS (SELECT 1 FROM cms_article_site s WHERE s.articleId = a.id AND s.siteId = :siteId AND s.status = :pubStatus))',
        { siteId: site.id, pubStatus: CMS_ARTICLE_STATUS.PUBLISHED }
      );
    // 与详情接口保持一致：当前语言没有译文的内容不进列表，
    // 否则列表会给出默认语言标题 + 该语言不存在的 slug，点开即 404
    if (lang !== fallbackLang) {
      qb.andWhere('b.id IS NOT NULL');
    }
    if (channelId) {
      qb.andWhere('a.channelId = :channelId', { channelId });
    }
    qb.orderBy('a.isTop', 'DESC')
      .addOrderBy('a.orderNum', 'ASC')
      .addOrderBy('a.publishedAt', 'DESC')
      .addOrderBy('a.id', 'DESC');

    const total = await qb.getCount();
    // leftJoin 语言表是 1:1，用 offset/limit 直接分页，避免 skip/take 的 distinct 子查询
    qb.offset((page - 1) * size).limit(size);
    const { entities, raw } = await qb.getRawAndEntities();
    const list = entities.map((e, i) => {
      const r = raw[i] || {};
      const parseSeo = (v: any) => {
        if (!v) return {};
        try {
          return JSON.parse(v);
        } catch (err) {
          return {};
        }
      };
      const hasCurrent = !!r.b_title;
      const seo = hasCurrent ? parseSeo(r.b_seo) : parseSeo(r.d_seo);
      return {
        id: e.id,
        channelId: e.channelId,
        cover: e.cover,
        author: e.author,
        isTop: e.isTop,
        isRecommend: e.isRecommend,
        publishedAt: e.publishedAt,
        title: r.b_title || r.d_title || null,
        summary: r.b_summary || r.d_summary || null,
        slug: r.b_slug || r.d_slug || null,
        seo: mergeSeo(site.seo, seo),
        // true 表示当前语言没有翻译，内容来自默认语言
        _fallback: !hasCurrent && !!r.d_title,
      };
    });
    const result = { list, pagination: { page, size, total } };
    await this.cacheService.trySet(cacheKey, result, 60);
    return result;
  }

  /**
   * 在指定站点下按 slug 定位文章
   * - 源站：article.siteId === site.id
   * - 分发站：cms_article_site 有记录且已发布
   * - 严格按请求语言匹配，不做默认语言回退：
   *   在 /en 下访问只有中文翻译的文章应 404，避免同一 slug 多语言 200 的重复内容
   */
  private async resolveArticleIdBySlug(
    site: any,
    lang: string,
    slug: string,
    now: Date
  ): Promise<number | null> {
    const tryLangs = [lang];
    for (const tryLang of tryLangs) {
      const rows = await this.articleLangEntity.find({
        where: { lang: tryLang, slug },
      });
      for (const row of rows) {
        const article = await this.articleEntity.findOne({
          where: { id: row.articleId, status: CMS_ARTICLE_STATUS.PUBLISHED },
        });
        if (!article) continue;
        if (article.publishedAt && article.publishedAt > now) continue;
        if (article.siteId === site.id) {
          return article.id;
        }
        const link = await this.articleSiteEntity.findOne({
          where: {
            articleId: article.id,
            siteId: site.id,
            status: CMS_ARTICLE_STATUS.PUBLISHED,
          },
        });
        if (link) {
          return article.id;
        }
      }
    }
    return null;
  }

  /**
   * 对外文章详情（id 或 slug）
   */
  async articleDetail(
    siteCode: string,
    opts: { lang?: string; id?: number; slug?: string }
  ): Promise<any> {
    const normalizedSlug = opts.slug
      ? String(opts.slug)
          .trim()
          .replace(/^\/+|\/+$/g, '')
          .toLowerCase()
      : undefined;
    // 非法 slug 在解析站点前直接拒绝，避免进入文章表查询。
    if (
      normalizedSlug !== undefined &&
      !/^[a-z0-9-]{1,120}$/.test(normalizedSlug)
    ) {
      throw new CoolCommException('文章不存在', 404);
    }
    if (
      opts.id !== undefined &&
      (!Number.isInteger(Number(opts.id)) || Number(opts.id) <= 0)
    ) {
      throw new CoolCommException('文章不存在', 404);
    }
    const site = await this.getSite(siteCode);
    this.guardService.check(site.id, this.ctx);
    const lang = opts.lang || site.defaultLang;
    const now = new Date();

    // 负缓存带上站点版本号：发布/下线/撤回/重试都会 bump 版本，
    // 否则刚撤回又重试的文章会一直被 45s 的负缓存挡住（真实踩过）。
    const siteVersion = await this.cacheService.getVersion(site.id);
    const negativeKey = `cms:open:not-found:${site.id}:${siteVersion}:${lang}:${
      opts.id || 0
    }:${normalizedSlug || ''}`;
    if (
      this.guardService.getNegative(negativeKey) ||
      (await this.cacheService.tryGet(negativeKey))
    ) {
      return this.guardService.notFound(site.id, this.ctx);
    }

    let articleId = opts.id ? Number(opts.id) : null;
    if (!articleId && normalizedSlug) {
      articleId = await this.resolveArticleIdBySlug(
        site,
        lang,
        normalizedSlug,
        now
      );
    }
    if (!articleId) {
      this.guardService.setNegative(negativeKey);
      await this.cacheService.trySet(negativeKey, { notFound: true }, 45);
      return this.guardService.notFound(site.id, this.ctx);
    }

    const article = await this.articleEntity.findOne({
      where: { id: articleId, status: CMS_ARTICLE_STATUS.PUBLISHED },
    });
    if (!article || (article.publishedAt && article.publishedAt > now)) {
      this.guardService.setNegative(negativeKey);
      await this.cacheService.trySet(negativeKey, { notFound: true }, 45);
      return this.guardService.notFound(site.id, this.ctx);
    }

    // 站点归属校验：本站原创，或已分发到本站且为已发布态，才允许读取（防止跨站串数据）
    const articleSite = await this.articleSiteEntity.findOne({
      where: { articleId, siteId: site.id },
    });
    const belongsToSite =
      article.siteId === site.id ||
      (!!articleSite && articleSite.status === CMS_ARTICLE_STATUS.PUBLISHED);
    if (!belongsToSite) {
      this.guardService.setNegative(negativeKey);
      await this.cacheService.trySet(negativeKey, { notFound: true }, 45);
      return this.guardService.notFound(site.id, this.ctx);
    }

    const langs = await this.articleLangEntity.find({
      where: { articleId },
    });
    const picked = pickLang(langs, lang, site.defaultLang, [
      'title',
      'content',
    ]);
    const langRow: any = picked.row || {};

    const channel = article.channelId
      ? await this.channelEntity.findOne({ where: { id: article.channelId } })
      : null;
    let channelSeo: any = {};
    if (channel) {
      const chLang = await this.channelLangEntity.findOne({
        where: { channelId: channel.id, lang },
      });
      if (!chLang) {
        const chDef = await this.channelLangEntity.findOne({
          where: { channelId: channel.id, lang: site.defaultLang },
        });
        channelSeo = chDef ? chDef.seo || {} : {};
      } else {
        channelSeo = chLang.seo || {};
      }
    }

    return {
      id: article.id,
      channelId: article.channelId,
      channelCode: channel ? channel.code : null,
      cover: article.cover,
      author: article.author,
      source: article.source,
      isTop: article.isTop,
      isRecommend: article.isRecommend,
      publishedAt: article.publishedAt,
      title: langRow.title || null,
      subtitle: langRow.subtitle || null,
      slug: langRow.slug || null,
      summary: langRow.summary || null,
      content:
        langRow.contentFormat === 'HTML' || !langRow.contentFormat
          ? sanitizeHtml(langRow.content || '')
          : langRow.content,
      contentFormat: langRow.contentFormat || 'HTML',
      extra: langRow.extra || null,
      tags: langRow.tags || [],
      seo: mergeSeo(site.seo, channelSeo, langRow.seo, articleSite?.seo),
      // 该文章实际有哪些语言版本（供前台输出 hreflang / 语言切换，避免指向 404）
      translations: langs
        .filter(l => !!l.slug)
        .map(l => ({ lang: l.lang, slug: l.slug })),
      _fallback: picked.fallback,
    };
  }
}
