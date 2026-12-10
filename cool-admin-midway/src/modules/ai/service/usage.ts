import { Inject, Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import * as moment from 'moment';
import { AiUsageLogEntity } from '../entity/usage_log';
import { AiTeamEntity } from '../entity/team';
import { AiMemberEntity } from '../entity/member';
import { AiModelEntity } from '../entity/model';
import { AiUsageDailyEntity } from '../entity/usage_daily';
import {
  DataScope,
  getScope as resolveDataScope,
  applyScope,
} from './data-scope';

/** 模型价格缓存项 */
interface PriceCacheItem {
  priceIn: number;
  priceOut: number;
  expireAt: number;
}

/** 价格缓存 TTL：60s，改价最多 1 分钟生效，避免热路径每次查库 */
const PRICE_TTL_MS = 60 * 1000;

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

  @InjectEntityModel(AiModelEntity)
  modelEntity: Repository<AiModelEntity>;

  @InjectEntityModel(AiUsageDailyEntity)
  usageDailyEntity: Repository<AiUsageDailyEntity>;

  @Inject()
  ctx: any;

  /** 模型单价缓存（进程内） */
  private priceCache: Map<string, PriceCacheItem> = new Map();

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
    // 只有成功的调用才产生成本（失败请求上游通常不计费）
    const cost =
      this.firstDefined(data.status, 1) && totalTokens > 0
        ? await this.calcCost(data.modelName, promptTokens, completionTokens)
        : 0;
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
      cost: cost.toFixed(6),
      extraUsage: this.stringifyExtra(data.extraUsage),
      duration: this.toNum(data.duration),
      firstTokenMs: this.nullableNum(data.firstTokenMs),
      isStream: data.isStream ? 1 : 0,
      httpStatus: this.nullableNum(data.httpStatus),
      status: this.firstDefined(data.status, 1) ? 1 : 0,
      errorCode: data.errorCode ?? null,
      errorMsg: data.errorMsg ?? null,
      clientIp: data.clientIp ?? null,
      isTest: data.isTest ? 1 : 0,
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
   * 计算单次调用成本（USD）
   * 公式：prompt/1000 * priceIn + completion/1000 * priceOut，四舍五入到 6 位小数。
   * 价格取不到（模型已删/未配价）时返回 0，不阻断记账。
   */
  async calcCost(
    modelName: string,
    promptTokens: number,
    completionTokens: number
  ): Promise<number> {
    if (!modelName) {
      return 0;
    }
    const price = await this.getPrice(modelName);
    if (!price) {
      return 0;
    }
    const cost =
      (Number(promptTokens) || 0) / 1000 * price.priceIn +
      (Number(completionTokens) || 0) / 1000 * price.priceOut;
    return Math.round(cost * 1e6) / 1e6;
  }

  /** 读模型单价（带 60s 进程内缓存，异常降级为未配置） */
  private async getPrice(modelName: string): Promise<PriceCacheItem | null> {
    const key = String(modelName);
    const now = Date.now();
    const hit = this.priceCache.get(key);
    if (hit && hit.expireAt > now) {
      return hit;
    }
    try {
      const m = await this.modelEntity.findOne({ where: { name: key } });
      if (!m) {
        return null;
      }
      const item: PriceCacheItem = {
        priceIn: this.toNum(m.priceIn),
        priceOut: this.toNum(m.priceOut),
        expireAt: now + PRICE_TTL_MS,
      };
      this.priceCache.set(key, item);
      return item;
    } catch {
      return null;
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
    const eqFields = [
      'teamId',
      'memberId',
      'apiKeyId',
      'channelId',
      'status',
      'isTest',
    ];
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
   * 数据可见范围：薄委托公共模块（行为零变化）
   */
  async getScope(): Promise<DataScope> {
    return resolveDataScope(this.ctx, this.teamEntity, this.memberEntity);
  }

  /**
   * 把数据范围条件拼到 QueryBuilder：薄委托公共模块
   */
  applyScopeToQueryBuilder(qb: any, scope: DataScope): void {
    return applyScope(qb, scope);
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

  /**
   * 日汇总：把 ai_usage_log 某一天的数据聚合进 ai_usage_daily（幂等，可重跑）
   * 维度：teamId + memberId + modelName + channelId；先删当天旧数据再批量插入
   * @param date YYYY-MM-DD，默认昨天
   */
  async rollupDaily(date?: string): Promise<{ date: string; rows: number }> {
    const day =
      date && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? date
        : moment()
            .subtract(1, 'day')
            .format('YYYY-MM-DD');

    const rows = await this.usageLogEntity
      .createQueryBuilder('log')
      .select('log.teamId', 'teamId')
      .addSelect('log.memberId', 'memberId')
      .addSelect('log.modelName', 'modelName')
      .addSelect('log.channelId', 'channelId')
      .addSelect('COUNT(1)', 'requests')
      .addSelect('COALESCE(SUM(log.promptTokens),0)', 'promptTokens')
      .addSelect('COALESCE(SUM(log.completionTokens),0)', 'completionTokens')
      .addSelect('COALESCE(SUM(log.totalTokens),0)', 'totalTokens')
      .addSelect('COALESCE(SUM(log.duration),0)', 'durationMs')
      .where('log.createTime LIKE :day', { day: `${day}%` })
      .groupBy('log.teamId')
      .addGroupBy('log.memberId')
      .addGroupBy('log.modelName')
      .addGroupBy('log.channelId')
      .getRawMany();

    await this.usageDailyEntity.delete({ date: day });

    if (rows.length) {
      await this.usageDailyEntity.insert(
        rows.map(r => ({
          date: day,
          teamId: r.teamId === null || r.teamId === undefined ? null : Number(r.teamId),
          memberId:
            r.memberId === null || r.memberId === undefined
              ? null
              : Number(r.memberId),
          modelName: r.modelName || null,
          channelId:
            r.channelId === null || r.channelId === undefined
              ? null
              : Number(r.channelId),
          requests: Number(r.requests) || 0,
          promptTokens: Number(r.promptTokens) || 0,
          completionTokens: Number(r.completionTokens) || 0,
          totalTokens: Number(r.totalTokens) || 0,
          durationMs: Number(r.durationMs) || 0,
        }))
      );
    }

    return { date: day, rows: rows.length };
  }

  /**
   * 区间回填：从 from 到 to（含）逐日重算，用于 ai_usage_daily 上线前的历史补数。
   * 单次最多 60 天，避免一次跑太久。
   */
  async rollupRange(from: string, to: string): Promise<any> {
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(from) || !re.test(to)) {
      throw new CoolCommException('日期格式应为 YYYY-MM-DD');
    }
    const start = moment(from, 'YYYY-MM-DD');
    const end = moment(to, 'YYYY-MM-DD');
    const days = end.diff(start, 'days') + 1;
    if (days < 1) {
      throw new CoolCommException('结束日期不能早于开始日期');
    }
    if (days > 60) {
      throw new CoolCommException('单次最多回填 60 天，请分段执行');
    }
    const results: any[] = [];
    for (let i = 0; i < days; i++) {
      const day = start.clone().add(i, 'day').format('YYYY-MM-DD');
      results.push(await this.rollupDaily(day));
    }
    return {
      from,
      to,
      days,
      rows: results.reduce((sum, r) => sum + (r.rows || 0), 0),
      detail: results,
    };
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
