import { Middleware, IMiddleware } from '@midwayjs/core';
import { Context, NextFunction } from '@midwayjs/koa';
import { CoolCommException } from '@cool-midway/core';

/**
 * 原始报文中间件（挂在开放 API / webhook 控制器最前，先于签名中间件执行）。
 *
 * 背景：海外 PSP 回调与开放 API 的 HMAC 签名必须基于「原始报文字节」。本框架的
 * koa-bodyparser 在解析 JSON / form / text / xml 时会把原文写入 `ctx.request.rawBody`。
 * 本中间件负责把该值归一化并做**失败关闭**校验：
 * - 无请求体（如 GET 查单）：归一为 ''，签名按空串计算；
 * - 有请求体但拿不到原始报文（bodyparser 未覆盖的 content-type 或读取失败）：
 *   直接 400 拒绝，绝不允许用重建报文/空串参与签名（否则攻击者可绕过验签）。
 *
 * 注意：本中间件不做二次读流，避免破坏下游 bodyparser 的解析；只消费其已产出的 rawBody。
 */
@Middleware()
export class PayRawBodyMiddleware
  implements IMiddleware<Context, NextFunction>
{
  resolve() {
    return async (ctx: Context, next: NextFunction) => {
      const headers: any = ctx.headers || {};
      const contentLength = headers['content-length'];
      const hasBody =
        (contentLength !== undefined && String(contentLength) !== '0') ||
        !!headers['transfer-encoding'];
      const raw = (ctx.request as any).rawBody;
      if (raw === undefined || raw === null) {
        if (hasBody) {
          // 有请求体却无原始报文：失败关闭，避免验签被绕过
          throw new CoolCommException('缺少原始请求报文，无法验签', 400);
        }
        (ctx.request as any).rawBody = '';
      }
      await next();
    };
  }

  static getName() {
    return 'payRawBody';
  }
}
