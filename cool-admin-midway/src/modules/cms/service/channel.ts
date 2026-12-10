import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { In, Repository } from 'typeorm';
import { CmsChannelEntity } from '../entity/channel';
import { CmsChannelLangEntity } from '../entity/channel_lang';
import { CmsArticleEntity } from '../entity/article';
import { CmsSiteService } from './site';
import { pickLang } from '../util/i18n';
import { upsertLangs } from '../util/lang-upsert';

/**
 * CMS 栏目服务（树形结构 + 多语言翻译）
 */
@Provide()
export class CmsChannelService extends BaseService {
  @InjectEntityModel(CmsChannelEntity)
  channelEntity: Repository<CmsChannelEntity>;

  @InjectEntityModel(CmsChannelLangEntity)
  channelLangEntity: Repository<CmsChannelLangEntity>;

  @InjectEntityModel(CmsArticleEntity)
  articleEntity: Repository<CmsArticleEntity>;

  @Inject()
  siteService: CmsSiteService;

  /**
   * 保存栏目（主表语言无关 + 翻译表按语言分别 upsert）
   * data: { channel: {...}, langs?: { [lang]: { name, path, seo } } }
   */
  async saveWithLangs(data: any, ctx: any): Promise<number> {
    const channel = (data && data.channel) || {};
    const langs = (data && data.langs) || null;
    const siteId = Number(channel.siteId || (ctx && ctx.cmsSiteId));
    if (!siteId) {
      throw new CoolCommException('缺少站点信息');
    }
    await this.siteService.assertSiteAccess(ctx, siteId);

    const {
      id,
      createTime,
      updateTime,
      tenantId,
      siteId: _ignoredSiteId,
      ...rest
    } = channel;
    const payload: any = { ...rest, siteId };

    let channelId: number;
    if (id) {
      const exist = await this.channelEntity.findOne({ where: { id } });
      if (!exist) {
        throw new CoolCommException('栏目不存在');
      }
      await this.channelEntity.update(id, payload);
      channelId = Number(id);
    } else {
      const saved = await this.channelEntity.save(payload);
      channelId = Number(saved.id);
    }

    await upsertLangs(
      this.channelLangEntity,
      { channelId },
      langs,
      (owner, lang, v) => ({
        channelId: owner.channelId,
        siteId,
        lang,
        name: v.name,
        path: v.path,
        seo: v.seo ?? null,
      })
    );
    return channelId;
  }

  /**
   * 栏目详情（含各语言翻译）
   */
  async detail(id: number, ctx: any): Promise<any> {
    const channel = await this.channelEntity.findOne({ where: { id } });
    if (!channel) {
      throw new CoolCommException('栏目不存在');
    }
    await this.siteService.assertSiteAccess(ctx, channel.siteId);
    const langs = await this.channelLangEntity.find({
      where: { channelId: id },
    });
    return { channel, langs };
  }

  /**
   * 栏目树
   */
  async tree(
    siteId: number,
    lang: string,
    ctx: any,
    defaultLang?: string
  ): Promise<any[]> {
    const sid = Number(siteId || (ctx && ctx.cmsSiteId));
    if (!sid) {
      throw new CoolCommException('缺少站点信息');
    }
    await this.siteService.assertSiteAccess(ctx, sid);

    const channels = await this.channelEntity.find({
      where: { siteId: sid },
      order: { orderNum: 'ASC', id: 'ASC' },
    });
    if (!channels.length) {
      return [];
    }
    const langRows = await this.channelLangEntity.find({
      where: { siteId: sid },
    });
    const byChannel: Record<number, any[]> = {};
    for (const row of langRows) {
      (byChannel[row.channelId] = byChannel[row.channelId] || []).push(row);
    }

    const nodes = channels.map(c => {
      const rows = byChannel[c.id] || [];
      const def =
        defaultLang || (langRows.length ? langRows[0].lang : undefined);
      const picked = pickLang(rows, lang, def, ['name', 'path']);
      const row = picked.row || {};
      return {
        ...c,
        name: row.name || null,
        path: row.path || null,
        seo: row.seo || null,
        langFallback: picked.fallback,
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
    return roots;
  }

  /**
   * 删除栏目：主表软删除 + 翻译表硬删除
   */
  async delete(ids: any): Promise<void> {
    const list = (Array.isArray(ids) ? ids : [ids])
      .map(v => Number(v))
      .filter(v => !isNaN(v));
    if (!list.length) {
      return;
    }

    // 存在子栏目时拒绝删除，避免 parentId 悬空
    const children = await this.channelEntity.count({
      where: { parentId: In(list) },
    });
    if (children > 0) {
      throw new CoolCommException(
        `选中的栏目下还有 ${children} 个子栏目，请先删除或移动子栏目`
      );
    }

    // 存在引用该栏目的文章时拒绝删除，避免 article.channelId 悬空
    const used = await this.articleEntity.count({
      where: { channelId: In(list) },
    });
    if (used > 0) {
      throw new CoolCommException(
        `选中的栏目下还有 ${used} 篇文章，请先迁移或删除文章后再删除栏目`
      );
    }

    await super.delete(list);
    await this.channelLangEntity.delete({ channelId: In(list as number[]) });
  }
}
