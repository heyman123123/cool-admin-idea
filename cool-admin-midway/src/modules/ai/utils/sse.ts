/**
 * SSE 分帧 / 心跳 / 结束 工具（AC-4）
 *
 * OpenAI 兼容流式响应格式：每帧 `data: {payload}\n\n`，结束补 `data: [DONE]\n\n`。
 * 本文件把「ctx.respond=false 后直接操作原生 ctx.res」的分帧与直写逻辑收敛到一处，
 * 保证网关各控制器输出的分帧完全一致，避免各 handler 各自拼字符串而漂移。
 *
 * 注意：Koa 在 ctx.respond=false 之后不再接管响应，因此写头、写帧、结束都必须
 * 直接操作 ctx.res（原生 ServerResponse），且需防止重复写 / 已结束后再写。
 */

/** SSE 响应默认头（关闭缓冲，保证逐块下发） */
const SSE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  // 关闭 nginx 等反向代理的缓冲，避免整包收齐才下发
  'X-Accel-Buffering': 'no',
};

/**
 * 判定原生响应是否还能写（未结束、未被销毁）
 */
function canWrite(res: any): boolean {
  return !!res && !res.writableEnded && !res.destroyed;
}

/**
 * 建立 SSE 响应：写 200 + 事件流响应头，并把响应交还给原生 ctx.res 直写。
 *
 * @param ctx Koa 上下文
 * @param extraHeaders 额外响应头（如 X-Request-Id）
 */
export function initSSE(ctx: any, extraHeaders?: Record<string, string>): void {
  if (!ctx || !ctx.res) {
    throw new Error('[ai][sse] ctx.res 缺失，无法建立 SSE 连接');
  }
  ctx.status = 200;
  const headers = { ...SSE_HEADERS, ...(extraHeaders || {}) };
  if (typeof ctx.set === 'function') {
    ctx.set(headers);
  } else if (ctx.res && typeof ctx.res.setHeader === 'function') {
    for (const key of Object.keys(headers)) {
      ctx.res.setHeader(key, headers[key]);
    }
  }
  // 关键：告诉 Koa 不要自动处理响应，后续直接写原生 res
  ctx.respond = false;
  // 立即 flush 响应头，客户端可尽快进入流式读取
  if (ctx.res && typeof ctx.res.flushHeaders === 'function') {
    ctx.res.flushHeaders();
  }
}

/**
 * 写一帧 JSON 数据：`data: {payload}\n\n`
 *
 * payload 语义上是一个完整 JSON 字符串（如上游 chat chunk）。
 * 若传入空串则原样写 `data: \n\n`（保留上游可能存在的空帧）。
 *
 * @param ctx Koa 上下文
 * @param data JSON 字符串
 */
export function writeSSE(ctx: any, data: string): void {
  if (!ctx || !canWrite(ctx.res)) {
    return;
  }
  ctx.res.write(`data: ${data}\n\n`);
}

/**
 * 写一条 SSE 注释帧（心跳保活）：`: {comment}\n\n`
 * 用于长连接空闲期防止代理/网关断开。
 */
export function writeSSEComment(ctx: any, comment = 'ping'): void {
  if (!ctx || !canWrite(ctx.res)) {
    return;
  }
  ctx.res.write(`: ${comment}\n\n`);
}

/**
 * 结束 SSE 流：补 `data: [DONE]\n\n` 后关闭响应。
 * 幂等：若响应已结束则不重复写。
 */
export function endSSE(ctx: any): void {
  if (!ctx || !canWrite(ctx.res)) {
    return;
  }
  ctx.res.write('data: [DONE]\n\n');
  ctx.res.end();
}

/**
 * 错误帧快捷写法（首字节后失败时使用）：把 OpenAI 错误体作为一帧 data 写入，
 * 调用方随后应调 `endSSE` 结束流。
 *
 * @param ctx Koa 上下文
 * @param payload OpenAI 错误体对象
 */
export function writeSSEError(ctx: any, payload: any): void {
  let body: string;
  try {
    body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  } catch {
    body =
      '{"error":{"message":"stream error","type":"ai_error","code":"AI_UPSTREAM_ERROR"}}';
  }
  writeSSE(ctx, body);
}

/**
 * 心跳定时器：每 intervalMs 写一条注释帧，返回清理函数。
 * 定时器已 unref，不阻塞进程退出。
 *
 * @param ctx Koa 上下文
 * @param intervalMs 间隔毫秒（默认 15000）
 * @returns 清理函数（流结束时必须调用）
 */
export function startSSEHeartbeat(ctx: any, intervalMs = 15000): () => void {
  const timer = setInterval(() => {
    try {
      writeSSEComment(ctx);
    } catch {
      // 忽略心跳写失败（连接已断开时无意义）
    }
  }, intervalMs);
  if (typeof (timer as any).unref === 'function') {
    (timer as any).unref();
  }
  return () => clearInterval(timer);
}
