import { Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';

/**
 * AI 厂商管理服务（标准 CRUD 继承 BaseService）
 *
 * 厂商为全局配置，仅后台管理员维护；标准 CRUD 由 @CoolController 生成，
 * 数据权限（团队/成员级）不作用于本页。
 */
@Provide()
export class AiProviderService extends BaseService {}
