import { BaseEntity, transformerJson } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

@Entity('saas_member')
@Index(['siteId', 'username'], { unique: true })
@Index(['siteId', 'phone'], { unique: true })
@Index(['siteId', 'email'], { unique: true })
export class SaasMemberEntity extends BaseEntity {
  @Index()
  @Column({ comment: '站点ID' })
  siteId: number;
  @Column({ comment: '用户名', length: 100 }) username: string;
  @Column({ comment: '手机', length: 30, nullable: true }) phone: string;
  @Column({ comment: '邮箱', length: 200, nullable: true }) email: string;
  @Column({ comment: '昵称', length: 100, nullable: true }) nickname: string;
  @Column({ comment: '密码散列', length: 255 }) passwordHash: string;
  @Column({
    comment: '自定义资料',
    type: 'json',
    transformer: transformerJson,
    nullable: true,
  })
  profile: any;
  @Column({
    comment: '状态',
    type: 'tinyint',
    default: 1,
    dict: ['禁用', '启用'],
  })
  status: number;
  @Column({ comment: '最后登录时间', type: 'datetime', nullable: true })
  lastLoginTime: Date;
}
