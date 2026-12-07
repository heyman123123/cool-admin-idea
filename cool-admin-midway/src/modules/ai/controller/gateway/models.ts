import { Get, Inject } from '@midwayjs/core';
import { Context } from '@midwayjs/koa';
import { CoolController } from '@cool-midway/core';
import { AiGatewayService } from '../../service/gateway';
import { toOpenAIError } from '../../utils/openai-error';

/**
 * 对外网关：GET /v1/models
 * 返回该平台 Key 可用且对成员开放的模型清单（OpenAI list 格式）。
 */
@CoolController({ prefix: '/v1', api: [] })
export class AiModelsGatewayController {
  @Inject()
  ctx: Context;

  @Inject()
  aiGatewayService: AiGatewayService;

  @Get('/models')
  async listModels() {
    try {
      const data = await this.aiGatewayService.handleModels(this.ctx);
      this.ctx.status = 200;
      this.ctx.body = data;
    } catch (e) {
      const { status, body: errBody } = toOpenAIError(e);
      this.ctx.status = status;
      this.ctx.body = errBody;
    }
  }
}
