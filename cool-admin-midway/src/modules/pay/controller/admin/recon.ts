import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { PayReconBatchEntity } from '../../entity/recon_batch';
import { PayReconService, BillInput } from '../../service/recon';

/**
 * 对账（批次 / 差错池 / 试算平衡）
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PayReconBatchEntity,
  pageQueryOp: {
    fieldEq: ['status', 'channelCode', 'billDate'],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminPayReconController extends BaseController {
  @Inject()
  reconService: PayReconService;

  @Post('/import', { summary: '导入渠道账单并匹配' })
  async import(
    @Body()
    body: {
      channelCode: string;
      billDate: string;
      bills: BillInput[];
      batchNo?: string;
    }
  ) {
    if (!body?.channelCode || !body?.bills?.length) {
      throw new CoolCommException('缺少渠道或账单数据');
    }
    return this.ok(await this.reconService.importBill(body));
  }

  @Post('/match', { summary: '重新匹配批次' })
  async match(@Body('batchId') batchId: number) {
    return this.ok(await this.reconService.match(Number(batchId)));
  }

  @Get('/diffs', { summary: '批次差错池' })
  async diffs(@Query('batchId') batchId: number) {
    return this.ok(await this.reconService.listDiffs(Number(batchId)));
  }

  @Post('/handleDiff', { summary: '处理差错' })
  async handleDiff(
    @Body()
    body: {
      id: number;
      handleStatus: number;
      handleType: string;
      handlerId: string;
      remark?: string;
    }
  ) {
    return this.ok(await this.reconService.handleDiff(body));
  }

  @Get('/trialBalance', { summary: '日终试算平衡' })
  async trialBalance(@Query('date') date?: string) {
    return this.ok(await this.reconService.dailyTrialBalance(date));
  }
}
