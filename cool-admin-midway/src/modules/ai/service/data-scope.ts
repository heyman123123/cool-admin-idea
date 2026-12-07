import { Repository } from 'typeorm';
import { AiTeamEntity } from '../entity/team';
import { AiMemberEntity } from '../entity/member';

/**
 * 数据可见范围
 * all=全量；team=本团队；member=本人；none=无数据
 */
export type DataScope =
  | { type: 'all' }
  | { type: 'team'; ids: number[] }
  | { type: 'member'; ids: number[] }
  | { type: 'none' };

/**
 * 数据可见范围：超管/接入管理员全量；团队负责人本团队；普通成员本人
 * 纯函数：不依赖 DI/装配顺序，供 usage / report 共用
 */
export async function getScope(
  ctx: any,
  teamEntity: Repository<AiTeamEntity>,
  memberEntity: Repository<AiMemberEntity>
): Promise<DataScope> {
  const admin = ctx?.admin;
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
  const teams = await teamEntity.find({
    where: { leaderUserId: userId },
    select: ['id'],
  });
  if (teams.length) {
    return { type: 'team', ids: teams.map(e => e.id) };
  }
  const members = await memberEntity.find({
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
export function applyScope(qb: any, scope: DataScope): void {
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
