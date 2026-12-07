import { Body, Inject, Post, Provide } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayChannelEntity } from '../../entity/channel';
import { PayChannelConfigService } from '../../service/channel/config';
import { ChannelRegistry } from '../../service/channel/registry';
import { CryptoUtil } from '../../service/crypto';

/**
 * 支付渠道管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: PayChannelEntity,
  listQueryOp: {
    fieldEq: ['status', 'type'],
    keyWordLikeFields: ['code', 'name'],
  },
})
export class AdminPayChannelController extends BaseController {
  @InjectEntityModel(PayChannelEntity)
  channelRepo: Repository<PayChannelEntity>;

  @Inject()
  channelConfig: PayChannelConfigService;

  @Inject()
  registry: ChannelRegistry;

  @Post('/setSecret', { summary: '设置渠道密钥（AES 加密存储）' })
  async setSecret(@Body() body: { id: number; secretConfig: any }) {
    if (!body?.id) throw new CoolCommException('缺少渠道 id');
    const plain =
      typeof body.secretConfig === 'string'
        ? body.secretConfig
        : JSON.stringify(body.secretConfig || {});
    await this.channelRepo.update(body.id, {
      secretConfig: CryptoUtil.encrypt(plain),
    } as any);
    return this.ok(null);
  }

  @Post('/test', { summary: '测试渠道连通性' })
  async test(@Body('code') code: string) {
    const cfg = await this.channelConfig.byCode(code);
    const adapter = this.registry.get(code);
    // 仅做适配器存在性与配置解析校验；真实网络调用交由业务动作
    return this.ok({
      code,
      adapter: !!adapter,
      hasSecret: Object.keys(cfg.secretConfig || {}).length > 0,
    });
  }
}
