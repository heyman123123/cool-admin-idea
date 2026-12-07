/**
 * 无上游 usage 时的 token 估算兜底
 *
 * 口径：字符数 / 4 向上取整（OpenAI 通用经验值）。
 * 注意：CJK 等宽字符会低估，仅用于上游未返回 usage 的兜底，调用方应标记 estimated=true。
 */

/**
 * 估算文本 token 数
 * @param text 待估算文本
 * @returns 非空文本至少返回 1；空文本返回 0
 */
export function estimateTokens(text: string): number {
  if (text === null || text === undefined) {
    return 0;
  }
  const str = String(text);
  if (!str) {
    return 0;
  }
  return Math.max(1, Math.ceil(str.length / 4));
}

/**
 * 估算 chat messages 的 prompt token（含每条消息结构开销），
 * 支持 content 为字符串或 [{type,text}] 多模态分段。
 */
export function estimateMessagesTokens(messages: any[]): number {
  if (!Array.isArray(messages) || messages.length === 0) {
    return 0;
  }
  let total = 0;
  for (const msg of messages) {
    if (!msg) {
      continue;
    }
    total += 4; // 每条消息角色/分隔等结构开销
    if (typeof msg.role === 'string') {
      total += estimateTokens(msg.role);
    }
    const content = msg.content;
    if (typeof content === 'string') {
      total += estimateTokens(content);
    } else if (Array.isArray(content)) {
      for (const part of content) {
        if (typeof part === 'string') {
          total += estimateTokens(part);
        } else if (part && typeof part.text === 'string') {
          total += estimateTokens(part.text);
        }
      }
    }
  }
  return total;
}
