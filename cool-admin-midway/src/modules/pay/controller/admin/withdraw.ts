import { Body, Inject, Post, Provide } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { Context } from '@midwayjs/koa';
import { PayWithdrawEntity } from '../../entity/withdraw';
import { PayWithdrawService } from '../../service/withdraw';
import { PayAuditService } from '../../service/audit';

/**
 * 提现审核
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PayWithdrawEntity,
  pageQueryOp: {
    fieldEq: ['reviewStatus', 'status', 'merchantId', 'currency'],
    keyWordLikeFields: ['merchantId'],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminPayWithdrawController extends BaseController {
  @Inject()
  withdrawService: PayWithdrawService;

  @Inject()
  auditService: PayAuditService;

  @Inject()
  ctx: Context;

  private operatorId(): string {
    return String((this.ctx as any)?.admin?.userId ?? '');
  }

  @Post('/approve', { summary: '审核通过' })
  async approve(@Body('id') id: number) {
    const before = await this.withdrawService.withdrawRepo.findOne({
      where: { id },
    });
    const res = await this.withdrawService.approve(
      Number(id),
      this.operatorId()
    );
    await this.auditService.record({
      action: 'withdraw_approve',
      targetType: 'withdraw',
      targetId: id,
      before,
      after: res,
    });
    return this.ok(res);
  }

  @Post('/reject', { summary: '审核驳回（解冻）' })
  async reject(@Body() body: { id: number; remark?: string }) {
    if (!body?.id) throw new CoolCommException('缺少提现单 id');
    await this.withdrawService.reject(
      Number(body.id),
      this.operatorId(),
      body.remark
    );
    await this.auditService.record({
      action: 'withdraw_reject',
      targetType: 'withdraw',
      targetId: body.id,
      after: { reviewStatus: 3 },
    });
    return this.ok(null);
  }

  @Post('/payout', { summary: '打款出款' })
  async payout(@Body('id') id: number) {
    const res = await this.withdrawService.payout(Number(id));
    await this.auditService.record({
      action: 'withdraw_payout',
      targetType: 'withdraw',
      targetId: id,
      after: { status: res?.status },
    });
    return this.ok(res);
  }
}
