import { Inject, Provide } from '@midwayjs/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import * as moment from 'moment';
import { AiApiKeyEntity } from '../entity/apikey';
import { AiMemberEntity } from '../entity/member';
import { BaseSysUserEntity } from '../../base/entity/sys/user';
import { AiCryptoService } from './crypto';
import { AiGatewayError } from '../utils/openai-error';

/** 平台 Key 状态：0 停用 / 1 正常 / 2 已过期 */
const STATUS_DISABLED = 0;
const STATUS_NORMAL = 1;
const STATUS_EXPIRED = 2;

/**
 * 平台 Key 服务（平台密钥的校验 / 权限 / 生成 / 重置 / 停用）
 *
 * 安全约定（AC-9 / AG-3）：
 * - 明文 `sk-` 仅在生成/重置的响应中出现一次，库中只存 sha256(keyHash) + keyPrefix；
 * - 校验走 `keyHash` 唯一索引 O(1) 查询（热路径不做额外写）；
 * - 加解密/摘要统一复用 AiCryptoService（密钥安全唯一实现点，禁止另起一套）。
 */
@Provide()
export class AiKeyService {
  @InjectEntityModel(AiApiKeyEntity)
  apikeyEntity: Repository<AiApiKeyEntity>;

  @InjectEntityModel(AiMemberEntity)
  memberEntity: Repository<AiMemberEntity>;

  @InjectEntityModel(BaseSysUserEntity)
  sysUserEntity: Repository<BaseSysUserEntity>;

  @Inject()
  crypto: AiCryptoService;

  /**
   * 校验平台 Key，返回对应的 Key 实体（含归属团队/成员/限制配置）
   *
   * 命中后由网关继续做权限/限流；无效/禁用/过期统一抛 401 AI_INVALID_KEY。
   * @param plainKey 请求头里带过来的明文 `sk-...`
   */
  async verify(plainKey: string): Promise<AiApiKeyEntity> {
    if (!plainKey || typeof plainKey !== 'string') {
      throw AiGatewayError.invalidKey('缺少 API Key');
    }
    const key = plainKey.trim();
    if (!key) {
      throw AiGatewayError.invalidKey('缺少 API Key');
    }
    // 一次带唯一索引的内存 sha256 + indexed 查询（AC-12 热路径指标）
    const keyHash = this.crypto.sha256(key);
    const ak = await this.apikeyEntity.findOne({ where: { keyHash } });
    if (!ak) {
      throw AiGatewayError.invalidKey();
    }
    if (Number(ak.status) === STATUS_DISABLED) {
      throw AiGatewayError.invalidKey('API Key 已禁用');
    }
    if (Number(ak.status) === STATUS_EXPIRED) {
      throw AiGatewayError.invalidKey('API Key 已过期');
    }
    if (ak.expiresAt && this.isExpired(ak.expiresAt)) {
      // 惰性把状态置为「已过期」，写入失败不影响本次判定
      this.markExpired(ak.id);
      throw AiGatewayError.invalidKey('API Key 已过期');
    }
    // 记录最近使用时间（60s 内不重复写，避免热路径每次都 UPDATE）
    this.touchLastUsed(ak.id);
    return ak;
  }

  /**
   * 记录 Key 最近使用时间。
   * 用条件更新把「是否该写」交给数据库判断，避免读改写与每次请求都写库。
   */
  private async touchLastUsed(keyId: number): Promise<void> {
    try {
      const now = moment().format('YYYY-MM-DD HH:mm:ss');
      const cutoff = moment()
        .subtract(60, 'seconds')
        .format('YYYY-MM-DD HH:mm:ss');
      await this.apikeyEntity
        .createQueryBuilder()
        .update(AiApiKeyEntity)
        .set({ lastUsedTime: now as any })
        .where('id = :id', { id: keyId })
        .andWhere('(lastUsedTime IS NULL OR lastUsedTime < :cutoff)', { cutoff })
        .execute();
    } catch {
      // 统计字段，写失败不影响请求
    }
  }

  /**
   * 预占 token 配额（原子）。
   *
   * 用条件 UPDATE 把「检查 + 占用」合成一条语句，避免并发请求同时通过检查后超卖。
   * 不限配额（tokenQuota 为空或 <=0）时直接返回 0，调用方无需结算。
   * @returns 预占的 token 数；0 表示该 Key 不限配额
   */
  async reserveTokens(
    ak: AiApiKeyEntity,
    estimate: number
  ): Promise<number> {
    const quota = this.toNullableNum(ak.tokenQuota);
    if (quota === null || quota <= 0) {
      return 0;
    }
    const reserved = Math.max(1, Math.trunc(Number(estimate) || 0));
    const result = await this.apikeyEntity
      .createQueryBuilder()
      .update(AiApiKeyEntity)
      .set({ usedTokens: () => 'usedTokens + :reserved' })
      .setParameter('reserved', reserved)
      .where('id = :id', { id: ak.id })
      .andWhere('usedTokens + :reserved <= :quota', { quota })
      .execute();
    if (!result.affected) {
      throw AiGatewayError.noPermission('该 Key 的 token 配额已用尽');
    }
    return reserved;
  }

  /**
   * 结算配额：实际用量与预占量的差额多退少补。
   * @param keyId Key id
   * @param reserved reserveTokens 的返回值（0 表示未预占，跳过）
   * @param actual 实际消耗 token
   */
  async settleTokens(
    keyId: number,
    reserved: number,
    actual: number
  ): Promise<void> {
    const delta = Math.trunc(Number(actual) || 0) - Math.trunc(reserved || 0);
    if (!reserved || delta === 0) {
      return;
    }
    const qb = this.apikeyEntity.createQueryBuilder().update(AiApiKeyEntity);
    if (delta > 0) {
      qb.set({ usedTokens: () => 'usedTokens + :delta' }).setParameter(
        'delta',
        delta
      );
    } else {
      qb.set({
        usedTokens: () => 'GREATEST(usedTokens - :delta, 0)',
      }).setParameter('delta', Math.abs(delta));
    }
    await qb.where('id = :id', { id: keyId }).execute();
  }

  /**
   * 权限校验（AC-2/AC-6）：模型白名单 / IP 白名单 / token 配额
   *
   * 任一不满足抛 403 AI_NO_PERMISSION；全部通过静默返回。
   * @param ak 已通过 verify 的 Key 实体
   * @param modelName 本次请求的对外模型名（列表类接口可传空）
   * @param clientIp 客户端 IP
   */
  async checkPermission(
    ak: AiApiKeyEntity,
    modelName: string,
    clientIp: string
  ): Promise<void> {
    if (!ak) {
      throw AiGatewayError.invalidKey();
    }
    this.assertModelAllowed(ak, modelName);
    this.assertIpAllowed(ak, clientIp);
    this.assertQuotaInBudget(ak);
    await this.assertMemberActive(ak);
  }

  /**
   * 生成平台 Key（AC-2）：返回新建 Key 的 id 与仅此一次的明文
   * @param dto Key 表单（teamId 必填、name 必填，其余限制项可选）
   */
  async create(dto: any): Promise<{ id: number; plainKey: string }> {
    const data = dto || {};
    const teamId = this.toNullableNum(data.teamId);
    if (teamId === null || teamId <= 0) {
      throw new Error('归属团队 teamId 必填');
    }
    const name = this.toNullableText(data.name);
    if (!name) {
      throw new Error('Key 名称 name 必填');
    }
    const memberId = this.toNullableNum(data.memberId);
    await this.assertMemberBelongsTeam(memberId, teamId);

    const { plain, hash, prefix } = this.crypto.genPlatformKey();
    const entity = this.apikeyEntity.create({
      teamId,
      memberId,
      name,
      keyHash: hash,
      keyPrefix: prefix,
      allowedModels: this.normalizeAllowedModels(data.allowedModels),
      rpm: this.toNullableNum(data.rpm) ?? 60,
      rpd: this.toNullableNum(data.rpd) ?? 0,
      tokenQuota: this.toNullableNum(data.tokenQuota),
      usedTokens: 0,
      ipWhitelist: this.toNullableText(data.ipWhitelist),
      expiresAt: this.toNullableText(data.expiresAt),
      status: STATUS_NORMAL,
      lastUsedTime: null,
    });
    const saved = await this.apikeyEntity.save(entity);
    return { id: saved.id, plainKey: plain };
  }

  /**
   * 重置平台 Key（AC-9）：换新 hash，旧 Key 立即失效；明文仅返回一次
   * @param id Key id
   */
  async regenerate(id: number): Promise<{ plainKey: string }> {
    const keyId = this.toNullableNum(id);
    if (keyId === null || keyId <= 0) {
      throw new Error('id 必填');
    }
    const ak = await this.apikeyEntity.findOneBy({ id: keyId });
    if (!ak) {
      throw new Error('平台 Key 不存在');
    }
    const { plain, hash, prefix } = this.crypto.genPlatformKey();
    await this.apikeyEntity.update(keyId, { keyHash: hash, keyPrefix: prefix });
    return { plainKey: plain };
  }

  /**
   * 启用/停用平台 Key（AC-9）：停用后该 Key 立即 401
   * @param id Key id
   * @param status 0 停用 / 1 正常（2 已过期由系统维护）
   */
  async setStatus(id: number, status: number): Promise<void> {
    const keyId = this.toNullableNum(id);
    if (keyId === null || keyId <= 0) {
      throw new Error('id 必填');
    }
    const st = Number(status);
    if (
      !Number.isInteger(st) ||
      [STATUS_DISABLED, STATUS_NORMAL].indexOf(st) === -1
    ) {
      throw new Error('非法状态，仅支持 0 停用 / 1 正常');
    }
    const ak = await this.apikeyEntity.findOneBy({ id: keyId });
    if (!ak) {
      throw new Error('平台 Key 不存在');
    }
    await this.apikeyEntity.update(keyId, { status: st });
  }

  /**
   * 原子累加已用 token（`UPDATE ... SET usedTokens = usedTokens + ?`）
   * 供网关计量调用，避免读改写竞态（技术方案 §2.2）。
   * @param id Key id
   * @param tokens 本次消耗 token（正数）
   */
  async addUsedTokens(id: number, tokens: number): Promise<void> {
    const keyId = Number(id);
    const delta = Math.trunc(Number(tokens));
    if (!Number.isFinite(keyId) || keyId <= 0) {
      return;
    }
    if (!Number.isFinite(delta) || delta <= 0) {
      return;
    }
    await this.apikeyEntity
      .createQueryBuilder()
      .update(AiApiKeyEntity)
      .set({ usedTokens: () => 'usedTokens + :delta' })
      .setParameter('delta', delta)
      .where('id = :id', { id: keyId })
      .execute();
  }

  // ---------------------------------------------------------------------------
  // 权限判断
  // ---------------------------------------------------------------------------

  /** 模型白名单：null/空=全部；否则必须命中 */
  private assertModelAllowed(ak: AiApiKeyEntity, modelName: string): void {
    const allowed = this.parseAllowedModels(ak.allowedModels);
    if (!allowed || allowed.length === 0) {
      return;
    }
    if (!modelName) {
      return;
    }
    if (allowed.indexOf(modelName) === -1) {
      throw AiGatewayError.noPermission(`该 Key 无权使用模型 ${modelName}`);
    }
  }

  /** IP 白名单：空=不限；支持精确 IP、`*` 通配、IPv4 CIDR、末尾 `*` 前缀 */
  private assertIpAllowed(ak: AiApiKeyEntity, clientIp: string): void {
    const list = this.parseIpWhitelist(ak.ipWhitelist);
    if (list.length === 0) {
      return;
    }
    const ip = this.normalizeIp(clientIp);
    if (!ip) {
      throw AiGatewayError.noPermission('无法识别客户端 IP');
    }
    const ok = list.some(entry => this.ipMatch(ip, entry));
    if (!ok) {
      throw AiGatewayError.noPermission(`IP ${ip} 不在白名单内`);
    }
  }

  /** token 配额：tokenQuota 为空/<=0=不限；已用 >= 配额则 403 */
  private assertQuotaInBudget(ak: AiApiKeyEntity): void {
    const quota = this.toNullableNum(ak.tokenQuota);
    if (quota === null || quota <= 0) {
      return;
    }
    const used = this.toNum(ak.usedTokens);
    if (used >= quota) {
      throw AiGatewayError.noPermission('该 Key 的 token 配额已用尽');
    }
  }

  /** 归属成员/系统用户已停用时拒绝（成员映射：ai_member → base_sys_user） */
  private async assertMemberActive(ak: AiApiKeyEntity): Promise<void> {
    const memberId = this.toNullableNum(ak.memberId);
    if (memberId === null || memberId <= 0) {
      return;
    }
    const member = await this.memberEntity.findOneBy({ id: memberId });
    if (member && Number(member.status) !== 1) {
      throw AiGatewayError.noPermission('归属成员已停用');
    }
    if (member && member.userId) {
      const user = await this.sysUserEntity.findOneBy({ id: member.userId });
      if (user && Number(user.status) !== 1) {
        throw AiGatewayError.noPermission('归属成员的系统账号已禁用');
      }
    }
  }

  /** 创建时的成员归属校验：成员必须存在且属于该团队，关联系统用户不能禁用 */
  private async assertMemberBelongsTeam(
    memberId: number | null,
    teamId: number
  ): Promise<void> {
    if (memberId === null || memberId <= 0) {
      return;
    }
    const member = await this.memberEntity.findOneBy({ id: memberId });
    if (!member) {
      throw new Error('成员不存在');
    }
    if (Number(member.teamId) !== Number(teamId)) {
      throw new Error('成员不属于该团队');
    }
    if (member.userId) {
      const user = await this.sysUserEntity.findOneBy({ id: member.userId });
      if (user && Number(user.status) !== 1) {
        throw new Error('关联的系统用户已禁用');
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 解析与兜底
  // ---------------------------------------------------------------------------

  /** 解析 allowedModels：JSON 数组 / 逗号分隔 / 数组；空返回 null（=全部） */
  private parseAllowedModels(raw: any): string[] | null {
    if (raw === null || raw === undefined || raw === '') {
      return null;
    }
    if (Array.isArray(raw)) {
      return raw.map(item => String(item).trim()).filter(Boolean);
    }
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) {
        return null;
      }
      try {
        const arr = JSON.parse(s);
        if (Array.isArray(arr)) {
          return arr.map(item => String(item).trim()).filter(Boolean);
        }
      } catch (e) {
        // 非 JSON，按逗号分隔兜底
      }
      return s
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
    }
    return null;
  }

  /** 入库前归一化 allowedModels：统一存 JSON 数组字符串，空存 null（=全部） */
  private normalizeAllowedModels(raw: any): string | null {
    const list = this.parseAllowedModels(raw);
    if (!list || list.length === 0) {
      return null;
    }
    return JSON.stringify(list);
  }

  /** 解析 IP 白名单：逗号/分号分隔 */
  private parseIpWhitelist(raw: any): string[] {
    if (!raw || typeof raw !== 'string') {
      return [];
    }
    return raw
      .split(/[,;]/)
      .map(item => item.trim())
      .filter(Boolean);
  }

  /** 归一化客户端 IP：去掉 IPv4-mapped 前缀 / 端口 / IPv6 方括号 */
  private normalizeIp(ip?: string): string {
    if (!ip) {
      return '';
    }
    let s = String(ip).trim();
    if (!s) {
      return '';
    }
    if (s.indexOf('::ffff:') === 0) {
      s = s.slice(7);
    }
    const bracket = s.match(/^\[(.+)\](?::\d+)?$/);
    if (bracket) {
      return bracket[1];
    }
    // IPv4:port
    const v4port = s.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
    if (v4port) {
      return v4port[1];
    }
    return s;
  }

  /** 单个白名单条目匹配 */
  private ipMatch(ip: string, entry: string): boolean {
    if (entry === '*' || entry === '0.0.0.0/0') {
      return true;
    }
    if (entry.indexOf('/') !== -1) {
      return this.ipv4InCidr(ip, entry);
    }
    if (entry.charAt(entry.length - 1) === '*') {
      return ip.indexOf(entry.slice(0, -1)) === 0;
    }
    return ip === entry;
  }

  /** IPv4 CIDR 匹配 */
  private ipv4InCidr(ip: string, cidr: string): boolean {
    const parts = cidr.split('/');
    if (parts.length !== 2) {
      return false;
    }
    const bits = Number(parts[1]);
    if (!Number.isInteger(bits) || bits < 0 || bits > 32) {
      return false;
    }
    const ipInt = this.ipv4ToInt(ip);
    const baseInt = this.ipv4ToInt(parts[0]);
    if (ipInt === null || baseInt === null) {
      return false;
    }
    if (bits === 0) {
      return true;
    }
    const mask = bits === 32 ? 0xffffffff : (0xffffffff << (32 - bits)) >>> 0;
    return (ipInt & mask) >>> 0 === (baseInt & mask) >>> 0;
  }

  /** IPv4 字符串 → 32 位无符号整数（非法返回 null） */
  private ipv4ToInt(ip: string): number | null {
    const parts = String(ip).split('.');
    if (parts.length !== 4) {
      return null;
    }
    let n = 0;
    for (const p of parts) {
      const num = Number(p);
      if (!Number.isInteger(num) || num < 0 || num > 255) {
        return null;
      }
      n = n * 256 + num;
    }
    return n >>> 0;
  }

  /** 过期判定：支持 `YYYY-MM-DD HH:mm:ss` 与 `YYYY-MM-DD`（日期按当日 23:59:59 计） */
  private isExpired(expiresAt: string): boolean {
    const raw = String(expiresAt).trim();
    const m = moment(raw, ['YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD'], true);
    if (!m.isValid()) {
      const loose = moment(raw);
      return loose.isValid() ? loose.isBefore(moment()) : false;
    }
    if (raw.length === 10) {
      m.endOf('day');
    }
    return m.isBefore(moment());
  }

  /** 惰性把 Key 置为「已过期」（尽力而为，不影响主流程） */
  private markExpired(id: number): void {
    this.apikeyEntity
      .update(id, { status: STATUS_EXPIRED })
      .catch(() => undefined);
  }

  private toNum(v: any): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  private toNullableNum(v: any): number | null {
    if (v === undefined || v === null || v === '') {
      return null;
    }
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  private toNullableText(v: any): string | null {
    if (v === undefined || v === null) {
      return null;
    }
    const s = String(v).trim();
    return s ? s : null;
  }
}
