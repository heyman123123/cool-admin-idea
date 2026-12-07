import { Body, Inject, Post } from '@midwayjs/core';
import { Context } from '@midwayjs/koa';
import { CoolController } from '@cool-midway/core';
import { AiGatewayService } from '../../service/gateway';
import { toOpenAIError } from '../../utils/openai-error';

/**
 * 对外网关：音频接口
 * - POST /v1/audio/transcriptions（multipart 转写，P1）
 * - POST /v1/audio/speech（语音合成，P2 规划：网关返回明确的未开放错误体）
 * `/v1` 免 JWT，平台 Key 自校验。
 */
@CoolController({ prefix: '/v1', api: [] })
export class AiAudioGatewayController {
  @Inject()
  ctx: Context;

  @Inject()
  aiGatewayService: AiGatewayService;

  @Post('/audio/transcriptions')
  async transcriptions(@Body() body: any) {
    try {
      const data = await this.aiGatewayService.handleAudio(this.ctx, body);
      this.ctx.status = 200;
      this.ctx.body = data;
    } catch (e) {
      const { status, body: errBody } = toOpenAIError(e);
      this.ctx.status = status;
      this.ctx.body = errBody;
    }
  }

  @Post('/audio/speech')
  async speech(@Body() body: any) {
    try {
      const data = await this.aiGatewayService.handleAudio(this.ctx, body);
      this.ctx.status = 200;
      this.ctx.body = data;
    } catch (e) {
      const { status, body: errBody } = toOpenAIError(e);
      this.ctx.status = status;
      this.ctx.body = errBody;
    }
  }
}
