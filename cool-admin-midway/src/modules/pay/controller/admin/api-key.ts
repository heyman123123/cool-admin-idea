import { Body, Inject, Post, Provide } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayApiKeyEntity } from '../../entity/api_key';
import { CryptoUtil } from '../../service/crypto';
import { genNo } from '../../service/seq';

/**
 * 开放 API Key（只存 hash，明文只在签发时返回一次）
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PayApiKeyEntity,
  pageQueryOp: {
    fieldEq: ['status', 'merchantId'],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminPayApiKeyController extends BaseController {
  @InjectEntityModel(PayApiKeyEntity)
  apiKeyRepo: Repository<PayApiKeyEntity>;

  @Post('/issue', { summary: '签发 API Key（明文仅返回一次）' })
  async issue(@Body() body: { merchantId: string; perms?: string }) {
    if (!body?.merchantId) throw new CoolCommException('缺少商户');
    const prefix = 'pk_' + genNo('').slice(0, 12).toLowerCase();
    const key = `${prefix}${CryptoUtil.randomToken(16)}`;
    const secret = `sk_${CryptoUtil.randomToken(24)}`;
    await this.apiKeyRepo.insert({
      merchantId: body.merchantId,
      keyPrefix: prefix,
      keyHash: CryptoUtil.sha256(key),
      secretHash: CryptoUtil.sha256(secret),
      status: 1,
      perms: body.perms || 'pay:read,pay:write',
    } as any);
    // 明文仅此次返回，之后无法再取
    return this.ok({ key, secret });
  }

  @Post('/revoke', { summary: '禁用 API Key' })
  async revoke(@Body('id') id: number) {
    await this.apiKeyRepo.update(Number(id), { status: 0 } as any);
    return this.ok(null);
  }
}
