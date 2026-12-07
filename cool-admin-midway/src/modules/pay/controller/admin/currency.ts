import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { PayCurrencyEntity } from '../../entity/currency';

/**
 * 币种管理
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: PayCurrencyEntity,
  listQueryOp: {
    fieldEq: ['status'],
    keyWordLikeFields: ['code', 'name'],
  },
})
export class AdminPayCurrencyController extends BaseController {}
