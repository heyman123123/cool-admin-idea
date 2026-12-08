import { Body, Inject, Post, Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiChannelEntity } from '../../entity/channel';
import { AiChannelService } from '../../service/channel';

/**
 * AI 渠道管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: AiChannelEntity,
  service: AiChannelService,
  // 厂商 Key 密文永不出现在详情里
  infoIgnoreProperty: ['apiKeyCipher'],
})
export class AdminAiChannelController extends BaseController {
  @Inject()
  aiChannelService: AiChannelService;

  /**
   * 测试渠道连通性
   */
  @Post('/test', { summary: '测试渠道连通性' })
  async test(@Body('id') id: number) {
    return this.ok(await this.aiChannelService.testConnect(id));
  }

  /**
   * 同步上游剩余额度（Magpie quotas 等，厂商支持时）
   */
  @Post('/syncQuota', { summary: '同步上游剩余额度' })
  async syncQuota(@Body('id') id: number) {
    return this.ok(await this.aiChannelService.syncQuota(id));
  }

  /**
   * 启用/停用渠道
   */
  @Post('/setStatus', { summary: '启用停用渠道' })
  async setStatus(@Body('id') id: number, @Body('status') status: number) {
    await this.aiChannelService.setStatus(id, status);
    return this.ok();
  }

  /**
   * 拉取上游模型（新建态用入参 baseUrl+apiKey，编辑态传 channelId）
   */
  @Post('/pullModels', { summary: '拉取上游模型' })
  async pullModels(
    @Body('channelId') channelId: number,
    @Body('baseUrl') baseUrl: string,
    @Body('apiKey') apiKey: string
  ) {
    return this.ok(
      await this.aiChannelService.pullModels({ channelId, baseUrl, apiKey })
    );
  }
}
