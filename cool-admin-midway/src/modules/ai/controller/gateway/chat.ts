import { Body, Inject, Post } from '@midwayjs/core';
import { Context } from '@midwayjs/koa';
import { CoolController } from '@cool-midway/core';
import { AiGatewayService } from '../../service/gateway';
import { toOpenAIError } from '../../utils/openai-error';

/**
 * 对外网关：POST /v1/chat/completions
 *
 * `/v1` 不在 `/admin/` 前缀下，天然免 JWT；平台 Key 由网关自校验。
 * 控制器只做参数透传：非流式回上游 JSON，流式由上游直写 ctx（SSE）。
 * 错误统一用 toOpenAIError 落成 OpenAI 错误体（含正确 HTTP 状态码）。
 */
@CoolController({ prefix: '/v1', api: [] })
export class AiChatGatewayController {
  @Inject()
  ctx: Context;

  @Inject()
  aiGatewayService: AiGatewayService;

  @Post('/chat/completions')
  async chatCompletions(@Body() body: any) {
    try {
      const data = await this.aiGatewayService.handleChat(this.ctx, body);
      if (data !== undefined) {
        this.ctx.status = 200;
        this.ctx.body = data;
      }
    } catch (e) {
      const { status, body: errBody } = toOpenAIError(e);
      this.ctx.status = status;
      this.ctx.body = errBody;
    }
  }
}
