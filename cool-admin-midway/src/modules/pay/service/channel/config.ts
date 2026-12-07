import { Provide } from '@midwayjs/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { CoolCommException } from '@cool-midway/core';
import { PayChannelEntity } from '../../entity/channel';
import { ChannelConfig } from './base';
import { CryptoUtil } from '../crypto';

/** 实体 → 运行时渠道配置（解密 secret） */
export function buildChannelConfig(e: PayChannelEntity): ChannelConfig {
  let extra: any = {};
  let secret: any = {};
  if (e.extraConfig) {
    try {
      extra = JSON.parse(e.extraConfig);
    } catch (err) {
      throw new CoolCommException(`渠道 ${e.code} extraConfig 不是合法 JSON`);
    }
  }
  if (e.secretConfig) {
    try {
      secret = JSON.parse(CryptoUtil.decrypt(e.secretConfig));
    } catch (err) {
      throw new CoolCommException(`渠道 ${e.code} secretConfig 解密失败`);
    }
  }
  return {
    channelId: e.id,
    code: e.code,
    name: e.name,
    extraConfig: extra,
    secretConfig: secret,
    supportCurrency: extra.supportCurrency,
    feeConfig: extra.feeConfig,
  };
}

@Provide()
export class PayChannelConfigService {
  @InjectEntityModel(PayChannelEntity)
  channelRepo: Repository<PayChannelEntity>;

  /** 启用的渠道，按优先级升序 */
  async listEnabled(): Promise<ChannelConfig[]> {
    const rows = await this.channelRepo.find({
      where: { status: 1 },
      order: { priority: 'ASC', id: 'ASC' },
    });
    return rows.map(buildChannelConfig);
  }

  async byCode(code: string): Promise<ChannelConfig> {
    const row = await this.channelRepo.findOne({ where: { code } });
    if (!row) throw new CoolCommException(`渠道不存在: ${code}`);
    return buildChannelConfig(row);
  }

  async byId(id: number): Promise<ChannelConfig> {
    const row = await this.channelRepo.findOne({ where: { id } });
    if (!row) throw new CoolCommException(`渠道不存在: ${id}`);
    return buildChannelConfig(row);
  }
}
