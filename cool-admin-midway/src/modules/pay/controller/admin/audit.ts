import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { PayAuditEntity } from '../../entity/audit';

/**
 * 审计日志（只读）
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PayAuditEntity,
  pageQueryOp: {
    fieldEq: ['action', 'targetType'],
    keyWordLikeFields: ['operatorName', 'targetId'],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminPayAuditController extends BaseController {}
