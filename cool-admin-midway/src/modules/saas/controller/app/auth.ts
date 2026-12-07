import { Body, Inject, Post } from '@midwayjs/core';
import {
  BaseController,
  CoolController,
  CoolTag,
  TagTypes,
} from '@cool-midway/core';
import { SaasAuthService } from '../../service/auth';

@CoolController({ prefix: '/app/saas/auth', description: '站点会员认证' })
export class SaasAuthController extends BaseController {
  @Inject() authService: SaasAuthService;
  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/register')
  async register(@Body() data: any) {
    return this.ok(await this.authService.register(data));
  }
  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/login')
  async login(@Body() data: any) {
    return this.ok(await this.authService.login(data));
  }
  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/refresh')
  async refresh(@Body() data: any) {
    return this.ok(
      await this.authService.refresh(data.refreshToken, Number(data.siteId))
    );
  }
  @CoolTag(TagTypes.IGNORE_TOKEN)
  @Post('/logout')
  async logout(@Body() data: any) {
    return this.ok(await this.authService.logout(data.refreshToken));
  }
}
