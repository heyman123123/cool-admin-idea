import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiMemberEntity } from '../../entity/member';
import { AiMemberService } from '../../service/member';

/**
 * AI 团队成员管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: AiMemberEntity,
  service: AiMemberService,
})
export class AdminAiMemberController extends BaseController {}
