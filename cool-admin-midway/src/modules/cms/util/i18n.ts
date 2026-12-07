/**
 * 多语言相关纯函数
 */

/**
 * 从多语言行中按 lang 取值，缺译回退默认语言
 * @param rows 语言行集合（须含 lang 字段）
 * @param lang 目标语言
 * @param defaultLang 默认语言
 * @param keyFields 判定“有翻译”的关键字段（任一非空即视为有翻译）
 * @returns { row, fallback } row 为空表示默认语言也缺失
 */
export function pickLang<T extends { lang: string }>(
  rows: T[],
  lang: string,
  defaultLang: string,
  keyFields: string[] = ['title', 'name']
): { row: T | null; fallback: boolean } {
  const list = rows || [];
  const target = list.find(r => r.lang === lang);
  const hit = target && keyFields.some(k => !isEmpty((target as any)[k]));
  if (hit) {
    return { row: target, fallback: false };
  }
  const def = list.find(r => r.lang === defaultLang);
  const defHit = def && keyFields.some(k => !isEmpty((def as any)[k]));
  if (defHit) {
    return { row: def, fallback: lang !== defaultLang };
  }
  // 目标语言行存在但关键字段为空、默认也无 -> 目标行原样返回
  if (target) {
    return { row: target, fallback: false };
  }
  return { row: null, fallback: false };
}

/**
 * 空值判定
 */
export function isEmpty(v: any): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}
