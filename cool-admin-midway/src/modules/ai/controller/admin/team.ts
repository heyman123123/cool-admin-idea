import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiTeamEntity } from '../../entity/team';
import { AiTeamService } from '../../service/team';

/**
 * AI 团队管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: AiTeamEntity,
  service: AiTeamService,
})
export class AdminAiTeamController extends BaseController {}
