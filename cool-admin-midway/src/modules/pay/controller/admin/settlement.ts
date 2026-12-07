import { Body, Get, Inject, Post, Provide, Query } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
} from '@cool-midway/core';
import { PaySettlementEntity } from '../../entity/settlement';
import { PaySettlementService } from '../../service/settlement';

/**
 * 结算单
 */
@Provide()
@CoolController({
  api: ['info', 'list', 'page'],
  entity: PaySettlementEntity,
  pageQueryOp: {
    fieldEq: ['status', 'receiverId', 'currency'],
    keyWordLikeFields: ['settlementNo', 'receiverName'],
    addOrderBy: { createTime: 'DESC' },
  },
})
export class AdminPaySettlementController extends BaseController {
  @Inject()
  settlementService: PaySettlementService;

  @Post('/create', { summary: '生成结算单' })
  async create(
    @Body()
    body: {
      receiverId: string;
      receiverName?: string;
      periodStart: string;
      periodEnd: string;
      currency: string;
    }
  ) {
    if (!body?.receiverId) throw new CoolCommException('缺少收款方');
    return this.ok(await this.settlementService.createSettlement(body));
  }

  @Post('/confirm', { summary: '结算确认' })
  async confirm(@Body('id') id: number) {
    return this.ok(await this.settlementService.confirm(Number(id)));
  }

  @Post('/payout', { summary: '打款完成' })
  async payout(@Body('id') id: number) {
    return this.ok(await this.settlementService.payout(Number(id)));
  }

  @Get('/items', { summary: '结算明细' })
  async items(@Query('id') id: number) {
    return this.ok(await this.settlementService.listItems(Number(id)));
  }

  @Get('/export', { summary: '导出结算单（按商户与周期）' })
  async exportData(
    @Query('receiverId') receiverId?: string,
    @Query('periodStart') periodStart?: string,
    @Query('periodEnd') periodEnd?: string,
    @Query('currency') currency?: string
  ) {
    const rows = await this.settlementService.exportData({
      receiverId,
      periodStart,
      periodEnd,
      currency,
    });
    return this.ok({ rows, total: rows.length });
  }
}
