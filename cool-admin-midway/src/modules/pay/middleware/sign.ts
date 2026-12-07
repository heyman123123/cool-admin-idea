import { InjectClient, Middleware, IMiddleware } from '@midwayjs/core';
import { Context, NextFunction } from '@midwayjs/koa';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CachingFactory, MidwayCache } from '@midwayjs/cache-manager';
import { CoolCommException } from '@cool-midway/core';
import { PayApiKeyEntity } from '../entity/api_key';
import { CryptoUtil } from '../service/crypto';

/**
 * 开放 API 签名中间件：
 * - X-Api-Key 定位应用（按 sha256 查库，库中不存明文）
 * - X-Timestamp + X-Nonce 防重放（5 分钟窗口 + nonce 缓存）
 * - X-Signature = HMAC-SHA256(sha256(secret), canonical)
 *   canonical = METHOD\nPATH\ntimestamp\nnonce\nrawBody
 */
@Middleware()
export class PaySignMiddleware implements IMiddleware<Context, NextFunction> {
  @InjectEntityModel(PayApiKeyEntity)
  apiKeyRepo: Repository<PayApiKeyEntity>;

  @InjectClient(CachingFactory, 'default')
  midwayCache: MidwayCache;

  resolve() {
    return async (ctx: Context, next: NextFunction) => {
      const headers: any = ctx.headers;
      const apiKey = headers['x-api-key'];
      const ts = headers['x-timestamp'];
      const nonce = headers['x-nonce'];
      const sign = headers['x-signature'];
      if (!apiKey || !ts || !nonce || !sign) {
        throw new CoolCommException('缺少签名头', 401);
      }
      const now = Date.now();
      if (Math.abs(now - Number(ts)) > 5 * 60 * 1000) {
        throw new CoolCommException('请求时间戳过期', 401);
      }
      const rec = await this.apiKeyRepo.findOne({
        where: { keyHash: CryptoUtil.sha256(String(apiKey)) },
      });
      if (!rec || rec.status !== 1) {
        throw new CoolCommException('无效的 API Key', 401);
      }
      const nonceKey = `pay:nonce:${rec.id}:${nonce}`;
      if (await this.midwayCache.get(nonceKey)) {
        throw new CoolCommException('重复请求 nonce', 401);
      }

      // 失败关闭：签名必须绑定原始报文；拿不到原文就拒绝，绝不用空串/重建报文签名
      const rawBody = (ctx.request as any).rawBody;
      if (rawBody === undefined || rawBody === null) {
        throw new CoolCommException('缺少原始请求报文，无法验签', 401);
      }
      const canonical = `${ctx.method}\n${ctx.path}\n${ts}\n${nonce}\n${rawBody}`;
      const expect = CryptoUtil.hmacSha256(rec.secretHash, canonical);
      if (!CryptoUtil.safeEqual(expect, String(sign))) {
        throw new CoolCommException('签名校验失败', 401);
      }
      await this.midwayCache.set(nonceKey, 1, 300);
      (ctx as any).payApiKey = rec;
      (ctx as any).payMerchantId = rec.merchantId;
      await next();
    };
  }
}
