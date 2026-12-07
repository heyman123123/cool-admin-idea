import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { PayRiskRuleEntity } from '../../entity/risk_rule';
import { PayRiskService } from '../../service/risk';

/**
 * 风控（KYC 限额规则 + 风险事件）
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: PayRiskRuleEntity,
  listQueryOp: {
    fieldEq: ['status', 'kycLevel', 'currency'],
  },
})
export class AdminPayRiskController extends BaseController {
  @Inject()
  riskService: PayRiskService;

  @Post('/check', { summary: '风控试算' })
  async check(
    @Body()
    body: {
      merchantId: string;
      orderNo?: string;
      amount: string;
      currency: string;
      kycLevel?: number;
      matchValues?: string[];
    }
  ) {
    if (!body?.merchantId || !body?.amount) {
      throw new CoolCommException('缺少商户或金额');
    }
    return this.ok(await this.riskService.checkRisk(body));
  }

  @Get('/events', { summary: '风险事件列表' })
  async events(@Query('page') page = 1, @Query('size') size = 20) {
    return this.ok(
      await this.riskService.listEvents(Number(page), Number(size))
    );
  }
}
