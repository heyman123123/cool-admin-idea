/**
 * 轻量 HTML 净化（入库 + 输出双向过滤）
 * 目的：剔除脚本、事件属性、javascript: 伪协议等 XSS 载体。
 * 说明：不追求完整白名单渲染，聚焦于阻断可执行脚本注入。
 */

const DANGEROUS_TAGS = [
  'script',
  'iframe',
  'object',
  'embed',
  'style',
  'link',
  'meta',
  'base',
  'form',
];

const DANGEROUS_ATTR = /\son\w+\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi;
const JS_PROTOCOL = /(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi;

export function sanitizeHtml(input: string): string {
  if (input === null || input === undefined) {
    return input as any;
  }
  if (typeof input !== 'string' || input === '') {
    return input;
  }
  let html = input;
  // 移除危险标签（含其内容）
  for (const tag of DANGEROUS_TAGS) {
    const pair = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    html = html.replace(pair, '');
    const selfClose = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    html = html.replace(selfClose, '');
  }
  // 移除 on* 事件属性
  html = html.replace(DANGEROUS_ATTR, '');
  // 移除 javascript: 伪协议
  html = html.replace(JS_PROTOCOL, '$1=$2$2');
  return html;
}

/**
 * 递归净化对象中的字符串字段（用于 extra 等 JSON）
 */
export function sanitizeDeep(value: any): any {
  if (typeof value === 'string') {
    return sanitizeHtml(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeDeep);
  }
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const k of Object.keys(value)) {
      out[k] = sanitizeDeep(value[k]);
    }
    return out;
  }
  return value;
}
