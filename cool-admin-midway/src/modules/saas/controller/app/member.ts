import { Body, Get, Inject, Patch } from '@midwayjs/core';
import { BaseController, CoolController } from '@cool-midway/core';
import { SaasAuthService } from '../../service/auth';

@CoolController({ prefix: '/app/saas', description: '站点会员个人中心' })
export class SaasMemberController extends BaseController {
  @Inject() authService: SaasAuthService;
  @Inject() ctx: any;
  @Get('/me') async me() {
    return this.ok(
      await this.authService.me(this.ctx.saas.memberId, this.ctx.saas.siteId)
    );
  }
  @Patch('/me') async updateProfile(@Body() data: any) {
    return this.ok(
      await this.authService.updateProfile(
        this.ctx.saas.memberId,
        this.ctx.saas.siteId,
        data
      )
    );
  }
  @Patch('/password') async password(@Body() data: any) {
    return this.ok(
      await this.authService.changePassword(
        this.ctx.saas.memberId,
        this.ctx.saas.siteId,
        data
      )
    );
  }
}
