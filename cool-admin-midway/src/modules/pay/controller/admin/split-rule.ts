import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { PaySplitRuleEntity } from '../../entity/split_rule';
import {
  PaySplitService,
  SplitItemInput,
  validateSplitItems,
} from '../../service/split';

/**
 * 分账规则
 */
@Provide()
@CoolController({
  api: ['add', 'delete', 'update', 'info', 'list', 'page'],
  entity: PaySplitRuleEntity,
  listQueryOp: {
    fieldEq: ['status', 'scopeType'],
    keyWordLikeFields: ['name', 'ruleNo'],
  },
})
export class AdminPaySplitRuleController extends BaseController {
  @Inject()
  splitService: PaySplitService;

  @Get('/items', { summary: '规则明细' })
  async items(@Query('ruleId') ruleId: number) {
    return this.ok(await this.splitService.getRuleWithItems(Number(ruleId)));
  }

  @Post('/validate', { summary: '校验分账合计（差额≠0 不允许保存）' })
  async validate(@Body('items') items: SplitItemInput[]) {
    return this.ok(validateSplitItems(items || []));
  }

  @Post('/save', { summary: '保存规则（含明细，校验合计）' })
  async save(
    @Body() body: { rule: Partial<PaySplitRuleEntity>; items: SplitItemInput[] }
  ) {
    if (!body?.rule) throw new CoolCommException('缺少规则信息');
    if (body.rule.id) {
      await this.splitService.ruleRepo.update(body.rule.id, body.rule as any);
      await this.splitService.updateRuleItems(body.rule.id, body.items || []);
      return this.ok(body.rule);
    }
    return this.ok(
      await this.splitService.createRule(body.rule, body.items || [])
    );
  }

  @Post('/execute', { summary: '对订单执行分账' })
  async execute(
    @Body() body: { orderId: number; ruleId?: number; items?: SplitItemInput[] }
  ) {
    return this.ok(await this.splitService.executeSplit(body));
  }
}
