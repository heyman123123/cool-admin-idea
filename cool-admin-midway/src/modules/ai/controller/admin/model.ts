import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiModelEntity } from '../../entity/model';
import { AiModelService } from '../../service/model';

/**
 * AI 对外逻辑模型管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: AiModelEntity,
  service: AiModelService,
})
export class AdminAiModelController extends BaseController {}
