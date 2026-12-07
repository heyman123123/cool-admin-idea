import { Body, Inject, Post, Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiProviderEntity } from '../../entity/provider';
import { AiProviderService } from '../../service/provider';

/**
 * AI 厂商管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: AiProviderEntity,
  service: AiProviderService,
})
export class AdminAiProviderController extends BaseController {}
