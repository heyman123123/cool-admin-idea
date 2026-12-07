import { Inject, Provide } from '@midwayjs/core';
import { CoolController, BaseController } from '@cool-midway/core';
import { Body, Get, Post, Query } from '@midwayjs/core';
import { PayAccountEntity } from '../../entity/account';
import { PayAccountService } from '../../service/account';

/**
 * 资金账户（只读：余额由记账推导，不允许后台直接改）
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PayAccountEntity,
  pageQueryOp: {
    fieldEq: ['accountType', 'ownerType', 'currency', 'status'],
    keyWordLikeFields: ['accountNo', 'ownerId'],
  },
})
export class AdminPayAccountController extends BaseController {
  @Inject()
  accountService: PayAccountService;

  @Get('/balances', { summary: '账户余额' })
  async balances(@Query('id') id: number) {
    return this.ok(await this.accountService.balances(Number(id)));
  }
}
