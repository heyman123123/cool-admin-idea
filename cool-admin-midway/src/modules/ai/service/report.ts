import { Inject, Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import * as moment from 'moment';
import { AiTeamEntity } from '../entity/team';
import { AiMemberEntity } from '../entity/member';
import { DataScope, getScope as resolveDataScope } from './data-scope';

/**
 * 报表维度定义（白名单，杜绝 SQL 注入）
 */
interface DimDef {
  keyExpr: string;
  nameExpr: string;
  join: string;
}

const DIMS: Record<string, DimDef> = {
  team: {
    keyExpr: 'a.teamId',
    nameExpr: "COALESCE(tm.name, CONCAT('团队#', a.teamId))",
    join: 'LEFT JOIN ai_team tm ON tm.id = a.teamId',
  },
  member: {
    keyExpr: 'a.memberId',
    nameExpr: "COALESCE(mb.name, CONCAT('成员#', a.memberId))",
    join: 'LEFT JOIN ai_member mb ON mb.id = a.memberId',
  },
  model: {
    keyExpr: 'a.modelName',
    nameExpr: "COALESCE(a.modelName, '未命名模型')",
    join: '',
  },
  channel: {
    keyExpr: 'a.channelId',
    nameExpr: "COALESCE(ch.name, CONCAT('渠道#', a.channelId))",
    join: 'LEFT JOIN ai_channel ch ON ch.id = a.channelId',
  },
  apikey: {
    keyExpr: 'a.apiKeyId',
    nameExpr:
      "COALESCE(CONCAT(ak.keyPrefix, '••••'), CONCAT('Key#', a.apiKeyId))",
    join: 'LEFT JOIN ai_apikey ak ON ak.id = a.apiKeyId',
  },
};

/**
 * AI 用量报表/大盘聚合服务
 * 报表直接 SUM(ai_usage_log)，与明细同源：合计=分组求和（误差 ≤0.1%）
 * 全部使用参数化原生 SQL，禁止字符串拼入外部值
 */
@Provide()
export class AiReportService extends BaseService {
  @InjectEntityModel(AiTeamEntity)
  teamEntity: Repository<AiTeamEntity>;

  @InjectEntityModel(AiMemberEntity)
  memberEntity: Repository<AiMemberEntity>;

  @Inject()
  ctx: any;

  /**
   * 用量报表：分组明细表 + 趋势 + 合计
   * @param query { from, to, dimension(team/member/model/channel/apikey), teamId?, modelName?, status? }
   */
  async usage(query: any): Promise<{ trend: any[]; rows: any[]; total: any }> {
    const q = query || {};
    const dimension = DIMS[q.dimension] ? q.dimension : 'team';
    const dim = DIMS[dimension];
    const { where, params } = await this.buildWhere(q);

    // 分组明细（合计=分组求和，与下方 total 同源同过滤）
    const rowsSql = `SELECT ${dim.keyExpr} AS dimensionValue,
        ${dim.nameExpr} AS dimensionName,
        COUNT(*) AS requests,
        COALESCE(SUM(a.promptTokens), 0) AS promptTokens,
        COALESCE(SUM(a.completionTokens), 0) AS completionTokens,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens,
        COALESCE(AVG(NULLIF(a.duration, 0)), 0) AS avgDuration
      FROM ai_usage_log a
      ${dim.join}
      WHERE 1 = 1 ${where}
      GROUP BY ${dim.keyExpr}, ${dim.nameExpr}
      ORDER BY totalTokens DESC`;
    const rowsRaw = await this.nativeQuery(rowsSql, params);

    // 合计（与明细同过滤条件，不分组）
    const totalSql = `SELECT COUNT(*) AS requests,
        COALESCE(SUM(a.promptTokens), 0) AS promptTokens,
        COALESCE(SUM(a.completionTokens), 0) AS completionTokens,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens,
        COALESCE(AVG(NULLIF(a.duration, 0)), 0) AS avgDuration
      FROM ai_usage_log a
      WHERE 1 = 1 ${where}`;
    const totalRaw = await this.nativeQuery(totalSql, params);
    const total = this.mapTotal(totalRaw[0] || {});

    // 按天趋势
    const trendSql = `SELECT LEFT(a.createTime, 10) AS date,
        COUNT(*) AS requests,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens
      FROM ai_usage_log a
      WHERE 1 = 1 ${where}
      GROUP BY LEFT(a.createTime, 10)
      ORDER BY date ASC`;
    const trendRaw = await this.nativeQuery(trendSql, params);

    const rows = (rowsRaw || []).map((r: any) => ({
      dimension: dimension,
      dimensionValue: r.dimensionValue,
      dimensionName: r.dimensionName,
      requests: this.toNum(r.requests),
      promptTokens: this.toNum(r.promptTokens),
      completionTokens: this.toNum(r.completionTokens),
      totalTokens: this.toNum(r.totalTokens),
      avgDuration: this.toNum(r.avgDuration),
    }));
    const trend = (trendRaw || []).map((r: any) => ({
      date: r.date,
      requests: this.toNum(r.requests),
      totalTokens: this.toNum(r.totalTokens),
    }));
    return { trend, rows, total };
  }

  /**
   * 日汇总报表：读 ai_usage_daily（数据由 rollupDaily 每日 00:10 汇总）
   * 用于大时间区间加速查询；avgDuration 由 durationMs 合计除以请求次数得出
   * @param query { from, to, dimension(team/member/model/channel) }
   */
  async daily(query: any): Promise<{ trend: any[]; rows: any[]; total: any }> {
    const q = query || {};
    const allow = ['team', 'member', 'model', 'channel'];
    const dimension = allow.includes(q.dimension) ? q.dimension : 'team';
    const dim = DIMS[dimension];

    let where = '';
    const params: any[] = [];
    const from = this.normFrom(q.from);
    const to = this.normTo(q.to);
    if (from) {
      where += ' AND d.date >= ?';
      params.push(String(from).slice(0, 10));
    }
    if (to) {
      where += ' AND d.date <= ?';
      params.push(String(to).slice(0, 10));
    }
    for (const f of ['teamId', 'memberId', 'channelId']) {
      if (this.notEmpty(q[f])) {
        where += ` AND d.${f} = ?`;
        params.push(q[f]);
      }
    }
    if (q.modelName) {
      where += ' AND d.modelName = ?';
      params.push(q.modelName);
    }
    const scope = await this.scopeSql();
    where += scope.sql.replace(/a\./g, 'd.');
    params.push(...scope.params);

    const join = dim.join.replace(/a\./g, 'd.');
    const keyExpr = dim.keyExpr.replace(/a\./g, 'd.');
    const nameExpr = dim.nameExpr.replace(/a\./g, 'd.');

    const rowsRaw = await this.nativeQuery(
      `SELECT ${keyExpr} AS dimensionValue,
        ${nameExpr} AS dimensionName,
        COALESCE(SUM(d.requests), 0) AS requests,
        COALESCE(SUM(d.promptTokens), 0) AS promptTokens,
        COALESCE(SUM(d.completionTokens), 0) AS completionTokens,
        COALESCE(SUM(d.totalTokens), 0) AS totalTokens,
        COALESCE(SUM(d.durationMs), 0) AS durationMs
      FROM ai_usage_daily d
      ${join}
      WHERE 1 = 1 ${where}
      GROUP BY ${keyExpr}, ${nameExpr}
      ORDER BY totalTokens DESC`,
      params
    );

    const totalRaw = await this.nativeQuery(
      `SELECT COALESCE(SUM(d.requests), 0) AS requests,
        COALESCE(SUM(d.promptTokens), 0) AS promptTokens,
        COALESCE(SUM(d.completionTokens), 0) AS completionTokens,
        COALESCE(SUM(d.totalTokens), 0) AS totalTokens,
        COALESCE(SUM(d.durationMs), 0) AS durationMs
      FROM ai_usage_daily d
      WHERE 1 = 1 ${where}`,
      params
    );

    const trendRaw = await this.nativeQuery(
      `SELECT d.date AS date,
        COALESCE(SUM(d.requests), 0) AS requests,
        COALESCE(SUM(d.totalTokens), 0) AS totalTokens
      FROM ai_usage_daily d
      WHERE 1 = 1 ${where}
      GROUP BY d.date
      ORDER BY d.date ASC`,
      params
    );

    const rows = (rowsRaw || []).map((r: any) => ({
      dimension: dimension,
      dimensionValue: r.dimensionValue,
      dimensionName: r.dimensionName,
      requests: this.toNum(r.requests),
      promptTokens: this.toNum(r.promptTokens),
      completionTokens: this.toNum(r.completionTokens),
      totalTokens: this.toNum(r.totalTokens),
      avgDuration: this.toNum(r.requests)
        ? Math.round(this.toNum(r.durationMs) / this.toNum(r.requests))
        : 0,
    }));
    const trend = (trendRaw || []).map((r: any) => ({
      date: r.date,
      requests: this.toNum(r.requests),
      totalTokens: this.toNum(r.totalTokens),
    }));
    const t = totalRaw && totalRaw[0] ? totalRaw[0] : {};
    const total = {
      requests: this.toNum(t.requests),
      promptTokens: this.toNum(t.promptTokens),
      completionTokens: this.toNum(t.completionTokens),
      totalTokens: this.toNum(t.totalTokens),
      avgDuration: this.toNum(t.requests)
        ? Math.round(this.toNum(t.durationMs) / this.toNum(t.requests))
        : 0,
    };
    return { trend, rows, total };
  }

  /**
   * 概览大盘聚合
   * @param range today / 7d / month
   */
  async overview(range: string): Promise<any> {
    const bounds = this.rangeBounds(range);
    const scope = await this.scopeSql();
    const where = `WHERE a.createTime >= ? AND a.createTime <= ? ${scope.sql}`;
    const params = [bounds.from, bounds.to, ...scope.params];

    const kpiSql = `SELECT COUNT(*) AS requests,
        COUNT(DISTINCT a.apiKeyId) AS activeKeys,
        COALESCE(SUM(a.promptTokens), 0) AS promptTokens,
        COALESCE(SUM(a.completionTokens), 0) AS completionTokens,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens,
        COALESCE(AVG(NULLIF(a.duration, 0)), 0) AS avgDuration,
        COALESCE(SUM(CASE WHEN a.status = 1 THEN 1 ELSE 0 END), 0) AS successRequests
      FROM ai_usage_log a ${where}`;
    const kpiRaw = (await this.nativeQuery(kpiSql, params))[0] || {};
    const requests = this.toNum(kpiRaw.requests);
    const successRequests = this.toNum(kpiRaw.successRequests);
    const kpi = {
      requests,
      activeKeys: this.toNum(kpiRaw.activeKeys),
      promptTokens: this.toNum(kpiRaw.promptTokens),
      completionTokens: this.toNum(kpiRaw.completionTokens),
      totalTokens: this.toNum(kpiRaw.totalTokens),
      avgDuration: this.toNum(kpiRaw.avgDuration),
      successRate: requests ? this.round4(successRequests / requests) : 0,
    };

    const trendSql = `SELECT LEFT(a.createTime, 10) AS date,
        COUNT(*) AS requests,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens
      FROM ai_usage_log a ${where}
      GROUP BY LEFT(a.createTime, 10)
      ORDER BY date ASC`;
    const trend = (await this.nativeQuery(trendSql, params)).map((r: any) => ({
      date: r.date,
      requests: this.toNum(r.requests),
      totalTokens: this.toNum(r.totalTokens),
    }));

    const channelSql = `SELECT a.channelId AS channelId,
        COALESCE(ch.name, CONCAT('渠道#', a.channelId)) AS name,
        ch.status AS status,
        COUNT(*) AS requests,
        COALESCE(SUM(CASE WHEN a.status = 1 THEN 1 ELSE 0 END), 0) AS successRequests,
        COALESCE(SUM(CASE WHEN a.status = 0 THEN 1 ELSE 0 END), 0) AS failRequests
      FROM ai_usage_log a
      LEFT JOIN ai_channel ch ON ch.id = a.channelId
      ${where}
      GROUP BY a.channelId, ch.name, ch.status
      ORDER BY requests DESC`;
    const channelHealth = (await this.nativeQuery(channelSql, params)).map(
      (r: any) => {
        const req = this.toNum(r.requests);
        const ok = this.toNum(r.successRequests);
        return {
          channelId: r.channelId,
          name: r.name,
          status: r.status,
          requests: req,
          failRequests: this.toNum(r.failRequests),
          successRate: req ? this.round4(ok / req) : 0,
        };
      }
    );

    const topTeamsSql = `SELECT a.teamId AS teamId,
        COALESCE(tm.name, CONCAT('团队#', a.teamId)) AS name,
        COUNT(*) AS requests,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens
      FROM ai_usage_log a
      LEFT JOIN ai_team tm ON tm.id = a.teamId
      ${where}
      GROUP BY a.teamId, tm.name
      ORDER BY totalTokens DESC
      LIMIT 5`;
    const topTeams = (await this.nativeQuery(topTeamsSql, params)).map(
      (r: any) => ({
        teamId: r.teamId,
        name: r.name,
        requests: this.toNum(r.requests),
        totalTokens: this.toNum(r.totalTokens),
      })
    );

    const topModelsSql = `SELECT a.modelName AS modelName,
        COUNT(*) AS requests,
        COALESCE(SUM(a.totalTokens), 0) AS totalTokens
      FROM ai_usage_log a
      ${where}
      GROUP BY a.modelName
      ORDER BY totalTokens DESC
      LIMIT 5`;
    const topModels = (await this.nativeQuery(topModelsSql, params)).map(
      (r: any) => ({
        modelName: r.modelName,
        requests: this.toNum(r.requests),
        totalTokens: this.toNum(r.totalTokens),
      })
    );

    const quotaAlerts = await this.quotaAlerts();

    return { kpi, trend, channelHealth, topTeams, topModels, quotaAlerts };
  }

  /**
   * 配额告警：token 配额使用率 ≥80% 的平台 Key
   */
  private async quotaAlerts(): Promise<any[]> {
    const scope = await this.scopeSql();
    const rows = await this.nativeQuery(
      `SELECT id, name, keyPrefix, teamId, usedTokens, tokenQuota,
          (usedTokens / tokenQuota) AS ratio
        FROM ai_apikey a
        WHERE tokenQuota IS NOT NULL AND tokenQuota > 0 ${scope.sql}
        ORDER BY ratio DESC
        LIMIT 10`,
      [...scope.params]
    );
    return (rows || [])
      .map((r: any) => ({
        id: r.id,
        name: r.name,
        keyPrefix: r.keyPrefix,
        teamId: r.teamId,
        usedTokens: this.toNum(r.usedTokens),
        tokenQuota: this.toNum(r.tokenQuota),
        ratio: this.round4(this.toNum(r.ratio)),
      }))
      .filter((r: any) => r.ratio >= 0.8);
  }

  /**
   * 组装报表/明细过滤条件（全部参数化）
   */
  private async buildWhere(q: any): Promise<{ where: string; params: any[] }> {
    let where = '';
    const params: any[] = [];
    const from = this.normFrom(q.from);
    const to = this.normTo(q.to);
    if (from) {
      where += ' AND a.createTime >= ?';
      params.push(from);
    }
    if (to) {
      where += ' AND a.createTime <= ?';
      params.push(to);
    }
    const eqFields = ['teamId', 'memberId', 'apiKeyId', 'channelId', 'status'];
    for (const f of eqFields) {
      if (this.notEmpty(q[f])) {
        where += ` AND a.${f} = ?`;
        params.push(q[f]);
      }
    }
    if (q.modelName) {
      where += ' AND a.modelName = ?';
      params.push(q.modelName);
    }
    const scope = await this.scopeSql();
    where += scope.sql;
    params.push(...scope.params);
    return { where, params };
  }

  /**
   * 数据可见范围转 SQL 片段（数组参数用 IN (?) 展开）
   */
  private async scopeSql(): Promise<{ sql: string; params: any[] }> {
    const scope = await this.getScope();
    if (scope.type === 'team') {
      return { sql: ' AND a.teamId IN (?)', params: [scope.ids] };
    }
    if (scope.type === 'member') {
      return { sql: ' AND a.memberId IN (?)', params: [scope.ids] };
    }
    if (scope.type === 'none') {
      return { sql: ' AND 1 = 0', params: [] };
    }
    return { sql: '', params: [] };
  }

  /**
   * 数据可见范围：薄委托公共模块（与 usage 一致）
   */
  private async getScope(): Promise<DataScope> {
    return resolveDataScope(this.ctx, this.teamEntity, this.memberEntity);
  }

  /**
   * 时间范围：today / 7d / month（默认近 7 天）
   */
  private rangeBounds(range: string): { from: string; to: string } {
    const now = moment();
    const to = now.format('YYYY-MM-DD') + ' 23:59:59';
    let start = now.clone().startOf('day');
    if (range === 'today') {
      start = now.clone().startOf('day');
    } else if (range === 'month') {
      start = now.clone().startOf('month');
    } else {
      // 默认近 7 天（含今天）
      start = now.clone().subtract(6, 'days').startOf('day');
    }
    return { from: start.format('YYYY-MM-DD') + ' 00:00:00', to };
  }

  private mapTotal(r: any): any {
    return {
      requests: this.toNum(r.requests),
      promptTokens: this.toNum(r.promptTokens),
      completionTokens: this.toNum(r.completionTokens),
      totalTokens: this.toNum(r.totalTokens),
      avgDuration: this.toNum(r.avgDuration),
    };
  }

  private toNum(v: any): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  private round4(v: number): number {
    return Math.round(v * 10000) / 10000;
  }

  private notEmpty(v: any): boolean {
    return v !== undefined && v !== null && v !== '';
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
}
