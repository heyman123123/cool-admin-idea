import { Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { AiUsageLogEntity } from '../../entity/usage_log';
import { AiUsageService } from '../../service/usage';

/**
 * AI 调用日志（只读）
 *
 * 不展示 prompt/response 原文（请求体在网关层不留存），仅展示元数据；
 * 分页与数据权限由 AiUsageService.page 统一处理。
 */
@Provide()
@CoolController({
  // 仅开放分页：AiUsageService.page 已带数据权限；不开放 list/info，避免绕过团队/成员范围读取
  api: ['page'],
  entity: AiUsageLogEntity,
  service: AiUsageService,
})
export class AdminAiLogController extends BaseController {}
