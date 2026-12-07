import { BaseEntity } from '../../base/entity/base';
import { Column, Entity } from 'typeorm';

/**
 * AI 团队
 */
@Entity('ai_team')
export class AiTeamEntity extends BaseEntity {
  @Column({ comment: '团队名', length: 100 })
  name: string;

  @Column({
    comment: '负责人（base_sys_user.id）',
    type: 'int',
    nullable: true,
  })
  leaderUserId: number;

  @Column({
    comment: '状态',
    type: 'tinyint',
    dict: ['停用', '启用'],
    default: 1,
  })
  status: number;

  @Column({ comment: '备注', length: 255, nullable: true })
  remark: string;
}
