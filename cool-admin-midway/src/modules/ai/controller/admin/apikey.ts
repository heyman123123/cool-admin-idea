import { Body, Inject, Post, Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiApiKeyEntity } from '../../entity/apikey';
import { AiApiKeyService } from '../../service/apikey';

/**
 * AI 平台 Key 管理
 *
 * 明文 Key 仅在 create / regenerate 的响应里出现一次，库内只存 hash+prefix。
 */
@Provide()
@CoolController({
  api: ['delete', 'update', 'info', 'list', 'page'],
  entity: AiApiKeyEntity,
  service: AiApiKeyService,
  // 库内只存哈希，详情也不回显
  infoIgnoreProperty: ['keyHash'],
})
export class AdminAiApiKeyController extends BaseController {
  @Inject()
  aiApiKeyService: AiApiKeyService;

  /**
   * 生成平台 Key（明文仅本次返回一次）
   */
  @Post('/create', { summary: '生成平台Key' })
  async create(@Body() dto: any) {
    return this.ok(await this.aiApiKeyService.create(dto));
  }

  /**
   * 重置平台 Key（旧 Key 立即失效）
   */
  @Post('/regenerate', { summary: '重置平台Key' })
  async regenerate(@Body('id') id: number) {
    return this.ok(await this.aiApiKeyService.regenerate(id));
  }

  /**
   * 启用/停用平台 Key
   */
  @Post('/setStatus', { summary: '启用停用平台Key' })
  async setStatus(@Body('id') id: number, @Body('status') status: number) {
    await this.aiApiKeyService.setStatus(id, status);
    return this.ok();
  }
}
