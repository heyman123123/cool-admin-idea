import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import * as moment from 'moment';
import { AiUsageLogEntity } from '../entity/usage_log';
import { AiTeamEntity } from '../entity/team';
import { AiMemberEntity } from '../entity/member';

/**
 * 数据可见范围
 * all=全量；team=本团队；member=本人；none=无数据
 */
type DataScope =
  | { type: 'all' }
  | { type: 'team'; ids: number[] }
  | { type: 'member'; ids: number[] }
  | { type: 'none' };

/**
 * AI 用量服务
 * 幂等写用量 + 明细分页 + 报表聚合（合计=分组求和，与明细同源）
 */
@Provide()
export class AiUsageService extends BaseService {
  @InjectEntityModel(AiUsageLogEntity)
  usageLogEntity: Repository<AiUsageLogEntity>;

  @InjectEntityModel(AiTeamEntity)
  teamEntity: Repository<AiTeamEntity>;

  @InjectEntityModel(AiMemberEntity)
  memberEntity: Repository<AiMemberEntity>;

  @Inject()
  ctx: any;

  /**
   * 幂等写一条用量记录
   * 依赖 ai_usage_log.requestId 唯一索引：重复插入捕获 ER_DUP_ENTRY 视为已记，不报错
   * 失败/超时/限流/上游错误同样落一条（status=失败 + errorCode），保证"失败也记账"
   * @param dto 用量数据
   */
  async record(dto: any): Promise<void> {
    const data = dto || {};
    const usage = data.usage || {};
    const promptTokens = this.toNum(
      this.firstDefined(data.promptTokens, usage.prompt_tokens)
    );
    const completionTokens = this.toNum(
      this.firstDefined(data.completionTokens, usage.completion_tokens)
    );
    const totalTokens = this.toNum(
      this.firstDefined(
        data.totalTokens,
        usage.total_tokens,
        promptTokens + completionTokens
      )
    );
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const entity = this.usageLogEntity.create({
      requestId: data.requestId,
      teamId: this.nullableNum(data.teamId),
      memberId: this.nullableNum(data.memberId),
      apiKeyId: this.nullableNum(data.apiKeyId),
      channelId: this.nullableNum(data.channelId),
      modelName: data.modelName ?? null,
      promptTokens,
      completionTokens,
      totalTokens,
      extraUsage: this.stringifyExtra(data.extraUsage),
      duration: this.toNum(data.duration),
      firstTokenMs: this.nullableNum(data.firstTokenMs),
      isStream: data.isStream ? 1 : 0,
      httpStatus: this.nullableNum(data.httpStatus),
      status: this.firstDefined(data.status, 1) ? 1 : 0,
      errorCode: data.errorCode ?? null,
      errorMsg: data.errorMsg ?? null,
      clientIp: data.clientIp ?? null,
      createTime: now as any,
      updateTime: now as any,
    });
    try {
      await this.usageLogEntity.insert(entity);
    } catch (e) {
      // 幂等：同一 requestId 只记一次
      if (this.isDupEntry(e)) {
        return;
      }
      throw e;
    }
  }

  /**
   * 调用明细分页（只读）
   * 支持 requestId 精确检索、团队/成员/Key/渠道/模型/状态/时间范围过滤，并按数据权限过滤
   * @param query 查询参数
   */
  async page(query: any): Promise<any> {
    const q = query || {};
    const qb = this.usageLogEntity.createQueryBuilder('a').select('a.*');
    if (q.requestId) {
      qb.andWhere('a.requestId = :requestId', { requestId: q.requestId });
    }
    const eqFields = ['teamId', 'memberId', 'apiKeyId', 'channelId', 'status'];
    for (const f of eqFields) {
      if (this.notEmpty(q[f])) {
        qb.andWhere(`a.${f} = :${f}`, { [f]: q[f] });
      }
    }
    if (q.modelName) {
      qb.andWhere('a.modelName = :modelName', { modelName: q.modelName });
    }
    const from = this.normFrom(q.from);
    const to = this.normTo(q.to);
    if (from) {
      qb.andWhere('a.createTime >= :from', { from });
    }
    if (to) {
      qb.andWhere('a.createTime <= :to', { to });
    }
    if (q.keyWord) {
      qb.andWhere(
        '(a.requestId LIKE :kw OR a.modelName LIKE :kw OR a.clientIp LIKE :kw)',
        { kw: `%${q.keyWord}%` }
      );
    }
    const scope = await this.getScope();
    this.applyScopeToQueryBuilder(qb, scope);
    return await this.entityRenderPage(qb, q);
  }

  /**
   * 数据可见范围：超管/接入管理员全量；团队负责人本团队；普通成员本人
   */
  async getScope(): Promise<DataScope> {
    const admin = this.ctx?.admin;
    if (!admin) {
      return { type: 'all' };
    }
    if (admin.username === 'admin') {
      return { type: 'all' };
    }
    const userId = admin.userId;
    if (!userId) {
      return { type: 'none' };
    }
    const teams = await this.teamEntity.find({
      where: { leaderUserId: userId },
      select: ['id'],
    });
    if (teams.length) {
      return { type: 'team', ids: teams.map(e => e.id) };
    }
    const members = await this.memberEntity.find({
      where: { userId },
      select: ['id'],
    });
    if (members.length) {
      return { type: 'member', ids: members.map(e => e.id) };
    }
    // 其余后台登录用户（接入管理员）→ 全量
    return { type: 'all' };
  }

  /**
   * 把数据范围条件拼到 QueryBuilder
   */
  applyScopeToQueryBuilder(qb: any, scope: DataScope): void {
    if (scope.type === 'team') {
      qb.andWhere('a.teamId IN (:...teamIds)', {
        teamIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'member') {
      qb.andWhere('a.memberId IN (:...memberIds)', {
        memberIds: scope.ids.length ? scope.ids : [-1],
      });
    } else if (scope.type === 'none') {
      qb.andWhere('1 = 0');
    }
  }

  /**
   * 数值兜底
   */
  private toNum(v: any): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  private nullableNum(v: any): number | null {
    if (v === undefined || v === null || v === '') {
      return null;
    }
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  private firstDefined(...vals: any[]): any {
    for (const v of vals) {
      if (v !== undefined && v !== null) {
        return v;
      }
    }
    return undefined;
  }

  private notEmpty(v: any): boolean {
    return v !== undefined && v !== null && v !== '';
  }

  private stringifyExtra(v: any): string | null {
    if (v === undefined || v === null || v === '') {
      return null;
    }
    return typeof v === 'string' ? v : JSON.stringify(v);
  }

  private normFrom(v?: string): string | null {
    if (!v) {
      return null;
    }
    return v.length === 10 ? `${v} 00:00:00` : v;
  }

  private normTo(v?: string): string | null {
    if (!v) {
      return null;
    }
    return v.length === 10 ? `${v} 23:59:59` : v;
  }

  /**
   * 唯一键冲突识别（MySQL ER_DUP_ENTRY / errno 1062 / 消息文案）
   */
  private isDupEntry(e: any): boolean {
    if (!e) {
      return false;
    }
    if (e.code === 'ER_DUP_ENTRY' || e.errno === 1062) {
      return true;
    }
    const msg = e.message || e.sqlMessage || '';
    return typeof msg === 'string' && /duplicate entry/i.test(msg);
  }
}
