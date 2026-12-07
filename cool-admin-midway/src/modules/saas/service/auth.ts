import { Config, Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import { CmsSiteEntity } from '../../cms/entity/site';
import { SaasMemberEntity } from '../entity/member';
import { SaasMemberIdentityEntity } from '../entity/member_identity';
import { SaasMemberTokenEntity } from '../entity/member_token';

export const PASSWORD_RULE = '密码长度至少 8 位，且同时包含字母和数字';

@Provide()
export class SaasAuthService extends BaseService {
  @InjectEntityModel(SaasMemberEntity)
  memberEntity: Repository<SaasMemberEntity>;
  @InjectEntityModel(SaasMemberIdentityEntity)
  identityEntity: Repository<SaasMemberIdentityEntity>;
  @InjectEntityModel(SaasMemberTokenEntity)
  tokenEntity: Repository<SaasMemberTokenEntity>;
  @InjectEntityModel(CmsSiteEntity) siteEntity: Repository<CmsSiteEntity>;
  @Config('module.base') baseConfig: any;
  @Inject() ctx: any;

  private async site(siteId: number): Promise<CmsSiteEntity> {
    const site = await this.siteEntity.findOne({
      where: { id: siteId, status: 1 },
    });
    if (!site) throw new CoolCommException('站点不存在或未启用', 404);
    return site;
  }

  async assertSite(siteId: number) {
    return this.site(siteId);
  }

  private validatePassword(password: string) {
    if (
      !password ||
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      throw new CoolCommException(PASSWORD_RULE, 400);
    }
  }

  private publicMember(member: SaasMemberEntity) {
    const { passwordHash, ...safe } = member;
    return safe;
  }

  private async issue(member: SaasMemberEntity) {
    const secret = this.baseConfig.jwt.secret;
    const jti = uuid();
    const refreshExpires = 7 * 24 * 3600;
    const access = jwt.sign(
      { type: 'saas-access', siteId: member.siteId, memberId: member.id },
      secret,
      { expiresIn: 2 * 3600 }
    );
    const refresh = jwt.sign(
      { type: 'saas-refresh', siteId: member.siteId, memberId: member.id, jti },
      secret,
      { expiresIn: refreshExpires }
    );
    await this.tokenEntity.save({
      siteId: member.siteId,
      memberId: member.id,
      jti,
      expiresAt: new Date(Date.now() + refreshExpires * 1000),
      revokedAt: null,
    });
    return {
      accessToken: access,
      refreshToken: refresh,
      accessExpiresIn: 7200,
      refreshExpiresIn: refreshExpires,
    };
  }

  async register(data: any) {
    const siteId = Number(data.siteId);
    await this.site(siteId);
    const username = String(data.username || '').trim();
    const phone = data.phone ? String(data.phone).trim() : null;
    const email = data.email ? String(data.email).trim().toLowerCase() : null;
    if (!username || (!phone && !email))
      throw new CoolCommException('用户名及手机或邮箱至少填写一项', 400);
    this.validatePassword(data.password);
    const duplicate = await this.memberEntity
      .createQueryBuilder('m')
      .where('m.siteId = :siteId', { siteId })
      .andWhere(
        '(m.username = :username OR (:phone IS NOT NULL AND m.phone = :phone) OR (:email IS NOT NULL AND m.email = :email))',
        { username, phone, email }
      )
      .getOne();
    if (duplicate) throw new CoolCommException('用户名、手机或邮箱已注册', 409);
    const member = await this.memberEntity.save({
      siteId,
      username,
      phone,
      email,
      nickname: data.nickname || username,
      passwordHash: await bcrypt.hash(data.password, 12),
      profile: data.profile || {},
      status: 1,
    });
    await this.identityEntity.save({
      siteId,
      memberId: member.id,
      provider: 'password',
      identifier: username,
      data: null,
    });
    return { member: this.publicMember(member), ...(await this.issue(member)) };
  }

  async login(data: any) {
    const siteId = Number(data.siteId);
    await this.site(siteId);
    const identifier = String(
      data.identifier || data.username || data.phone || data.email || ''
    ).trim();
    const member = await this.memberEntity
      .createQueryBuilder('m')
      .where('m.siteId = :siteId', { siteId })
      .andWhere(
        '(m.username = :identifier OR m.phone = :identifier OR m.email = :identifier)',
        { identifier }
      )
      .getOne();
    if (
      !member ||
      member.status !== 1 ||
      !(await bcrypt.compare(String(data.password || ''), member.passwordHash))
    )
      throw new CoolCommException('账号或密码不正确', 401);
    member.lastLoginTime = new Date();
    await this.memberEntity.save(member);
    return { member: this.publicMember(member), ...(await this.issue(member)) };
  }

  async refresh(refreshToken: string, siteId: number) {
    let decoded: any;
    try {
      decoded = jwt.verify(refreshToken, this.baseConfig.jwt.secret);
    } catch {
      throw new CoolCommException('刷新令牌无效或已过期', 401);
    }
    if (
      decoded.type !== 'saas-refresh' ||
      Number(decoded.siteId) !== Number(siteId)
    )
      throw new CoolCommException('刷新令牌无效', 401);
    const row = await this.tokenEntity.findOne({
      where: { jti: decoded.jti, siteId, memberId: decoded.memberId },
    });
    if (!row || row.revokedAt || row.expiresAt <= new Date())
      throw new CoolCommException('刷新令牌无效或已吊销', 401);
    row.revokedAt = new Date();
    await this.tokenEntity.save(row);
    const member = await this.memberEntity.findOne({
      where: { id: decoded.memberId, siteId, status: 1 },
    });
    if (!member) throw new CoolCommException('账号已停用', 401);
    return { member: this.publicMember(member), ...(await this.issue(member)) };
  }

  async logout(refreshToken: string) {
    try {
      const decoded: any = jwt.decode(refreshToken);
      if (decoded?.jti)
        await this.tokenEntity.update(
          { jti: decoded.jti },
          { revokedAt: new Date() }
        );
    } catch {
      /* 登出幂等 */
    }
    return { success: true };
  }

  async me(memberId: number, siteId: number) {
    const member = await this.memberEntity.findOne({
      where: { id: memberId, siteId, status: 1 },
    });
    if (!member) throw new CoolCommException('登录失效', 401);
    return this.publicMember(member);
  }

  async updateProfile(memberId: number, siteId: number, data: any) {
    const member = await this.memberEntity.findOne({
      where: { id: memberId, siteId },
    });
    if (!member) throw new CoolCommException('账号不存在', 404);
    if (data.nickname !== undefined)
      member.nickname = String(data.nickname).slice(0, 100);
    if (data.profile !== undefined) member.profile = data.profile;
    await this.memberEntity.save(member);
    return this.publicMember(member);
  }

  async changePassword(memberId: number, siteId: number, data: any) {
    const member = await this.memberEntity.findOne({
      where: { id: memberId, siteId },
    });
    if (
      !member ||
      !(await bcrypt.compare(
        String(data.oldPassword || ''),
        member.passwordHash
      ))
    )
      throw new CoolCommException('原密码不正确', 400);
    this.validatePassword(data.password);
    member.passwordHash = await bcrypt.hash(data.password, 12);
    await this.memberEntity.save(member);
    await this.tokenEntity.update(
      { memberId, siteId },
      { revokedAt: new Date() }
    );
    return { success: true };
  }

  async resetPassword(memberId: number, siteId: number, password: string) {
    this.validatePassword(password);
    const member = await this.memberEntity.findOne({
      where: { id: memberId, siteId },
    });
    if (!member) throw new CoolCommException('账号不存在', 404);
    member.passwordHash = await bcrypt.hash(password, 12);
    await this.memberEntity.save(member);
    await this.tokenEntity.update(
      { memberId, siteId },
      { revokedAt: new Date() }
    );
    return { success: true };
  }
}
