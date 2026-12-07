import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 成员
 */
@Entity('ai_member')
export class AiMemberEntity extends BaseEntity {
  @Index()
  @Column({ comment: '所属团队', type: 'int' })
  teamId: number;

  @Column({ comment: '姓名', length: 60 })
  name: string;

  @Index()
  @Column({ comment: '可挂 base_sys_user.id', type: 'int', nullable: true })
  userId: number;

  @Column({ comment: '邮箱（列表脱敏）', length: 120, nullable: true })
  email: string;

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
