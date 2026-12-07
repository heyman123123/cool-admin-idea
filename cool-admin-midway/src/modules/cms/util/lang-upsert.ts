import { Repository } from 'typeorm';

/**
 * 多语言翻译表通用 upsert（栏目/文章等共用）
 *
 * 统一约定：翻译表以「归属外键 + lang」为唯一定位维度，
 * 存在则按主键更新，不存在则插入；语言之间互不覆盖。
 *
 * @param repo   翻译表仓储
 * @param owner  归属键，如 { channelId } / { articleId }
 * @param langs  语言 -> 字段对象，如 { 'zh-cn': { name, path }, 'en': {...} }
 * @param build  把（归属键, 语言, 值）组装成完整的一行数据
 */
export async function upsertLangs<T>(
  repo: Repository<any>,
  owner: Record<string, number>,
  langs: Record<string, any> | null | undefined,
  build: (owner: Record<string, number>, lang: string, value: any) => T
): Promise<void> {
  if (!langs || typeof langs !== 'object') {
    return;
  }
  for (const lang of Object.keys(langs)) {
    const value = langs[lang] || {};
    const row = await repo.findOne({
      where: { ...owner, lang } as any,
    });
    const payload = build(owner, lang, value) as any;
    if (row) {
      await repo.update(row.id, payload);
    } else {
      await repo.save(payload);
    }
  }
}
