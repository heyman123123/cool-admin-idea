import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { PayBlacklistEntity } from '../../entity/blacklist';

/**
 * 黑名单 / AML
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: PayBlacklistEntity,
  listQueryOp: {
    fieldEq: ['listType', 'matchType', 'status'],
    keyWordLikeFields: ['matchValue', 'source'],
  },
})
export class AdminPayBlacklistController extends BaseController {}
