import { Body, Inject, Param, Post, Provide } from '@midwayjs/core';
import {
  CoolController,
  BaseController,
  CoolCommException,
  CoolTag,
  TagTypes,
} from '@cool-midway/core';
import { Context } from '@midwayjs/koa';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { PayWebhookEntity } from '../../entity/webhook';
import { PayOrderEntity } from '../../entity/order';
import { PayWithdrawEntity } from '../../entity/withdraw';
import { PayChannelConfigService } from '../../service/channel/config';
import { ChannelRegistry } from '../../service/channel/registry';
import { PayDepositService } from '../../service/deposit';
import { PayWithdrawService } from '../../service/withdraw';
import { CryptoUtil } from '../../service/crypto';
import { nowStr } from '../../service/seq';
import { PayRawBodyMiddleware } from '../../middleware/raw-body';

/**
 * 渠道回调（去重 + 验签 + 归一处理；以主动查单为准）
 */
@Provide()
@CoolController({ api: [] }, { middleware: [PayRawBodyMiddleware] })
export class AppPayWebhookController extends BaseController {
  @InjectEntityModel(PayWebhookEntity)
  webhookRepo: Repository<PayWebhookEntity>;

  @InjectEntityModel(PayOrderEntity)
  orderRepo: Repository<PayOrderEntity>;

  @InjectEntityModel(PayWithdrawEntity)
  withdrawRepo: Repository<PayWithdrawEntity>;

  @Inject()
  channelConfig: PayChannelConfigService;

  @Inject()
  registry: ChannelRegistry;

  @Inject()
  depositService: PayDepositService;

  @Inject()
  withdrawService: PayWithdrawService;

  @Inject()
  ctx: Context;

  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/:channelCode', { summary: '渠道异步回调' })
  async notify(@Param('channelCode') channelCode: string, @Body() body: any) {
    // 失败关闭：验签必须基于原始报文；拿不到原文直接拒绝，不用 JSON.stringify 重建
    const rawBody = (this.ctx.request as any).rawBody;
    if (rawBody === undefined || rawBody === null) {
      throw new CoolCommException('缺少原始请求报文，无法验签', 401);
    }
    const cfg = await this.channelConfig.byCode(channelCode);
    const adapter = this.registry.get(channelCode);

    const dedupeKey = `${channelCode}:${
      body?.eventId || body?.id || CryptoUtil.sha256(rawBody)
    }`;
    // 去重：唯一键冲突即已处理
    try {
      await this.webhookRepo.insert({
        channelCode,
        dedupeKey,
        rawBody,
        signStatus: 0,
        processStatus: 1,
      } as any);
    } catch (e) {
      return this.ok({ code: 'DUPLICATE', message: '已处理' });
    }

    const verified = adapter.verifyCallback(
      rawBody,
      this.ctx.headers as any,
      cfg
    );
    const rec = await this.webhookRepo.findOne({ where: { dedupeKey } });
    if (!verified) {
      await this.webhookRepo.update(rec.id, {
        signStatus: 0,
        processStatus: 4,
        errorMsg: '验签失败',
        processTime: nowStr(),
      } as any);
      throw new CoolCommException('验签失败', 401);
    }
    await this.webhookRepo.update(rec.id, { signStatus: 1 } as any);

    try {
      const parsed = await adapter.parseCallback(rawBody, cfg);
      // 1) 充值订单
      const order = await this.orderRepo.findOne({
        where: { channelOrderNo: parsed.channelOrderNo },
      });
      if (order) {
        await this.webhookRepo.update(rec.id, {
          orderNo: order.orderNo,
        } as any);
        if (parsed.status === 'SUCCESS') {
          await this.depositService.confirmPaid(
            order.orderNo,
            parsed.channelOrderNo,
            parsed.paidAt
          );
        } else if (parsed.status === 'FAILED' || parsed.status === 'CLOSED') {
          if (order.status !== 3) {
            await this.orderRepo.update(order.id, { status: 4 } as any);
          }
        }
      } else {
        // 2) 提现出款回调
        const withdraw = await this.withdrawRepo.findOne({
          where: { channelOrderNo: parsed.channelOrderNo },
        });
        if (withdraw && parsed.status === 'SUCCESS' && withdraw.status !== 3) {
          await this.withdrawService.settleSuccess(
            withdraw,
            parsed.channelOrderNo
          );
        }
      }
      await this.webhookRepo.update(rec.id, {
        processStatus: 3,
        processTime: nowStr(),
      } as any);
      return this.ok({ code: 'SUCCESS' });
    } catch (err: any) {
      await this.webhookRepo.update(rec.id, {
        processStatus: 4,
        errorMsg: String(err?.message || err).slice(0, 500),
        processTime: nowStr(),
      } as any);
      throw err;
    }
  }
}
