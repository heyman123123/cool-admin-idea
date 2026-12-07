import { Body, Inject, Post } from '@midwayjs/core';
import { Context } from '@midwayjs/koa';
import { CoolController } from '@cool-midway/core';
import { AiGatewayService } from '../../service/gateway';
import { toOpenAIError } from '../../utils/openai-error';

/**
 * 对外网关：POST /v1/images/generations
 * `/v1` 免 JWT，平台 Key 自校验；直回上游原始 JSON（含图片数据）。
 */
@CoolController({ prefix: '/v1', api: [] })
export class AiImageGatewayController {
  @Inject()
  ctx: Context;

  @Inject()
  aiGatewayService: AiGatewayService;

  @Post('/images/generations')
  async generations(@Body() body: any) {
    try {
      const data = await this.aiGatewayService.handleImage(this.ctx, body);
      this.ctx.status = 200;
      this.ctx.body = data;
    } catch (e) {
      const { status, body: errBody } = toOpenAIError(e);
      this.ctx.status = status;
      this.ctx.body = errBody;
    }
  }
}
