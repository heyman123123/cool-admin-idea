import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

@Entity('saas_member_identity')
@Index(['siteId', 'provider', 'identifier'], { unique: true })
export class SaasMemberIdentityEntity extends BaseEntity {
  @Column({ comment: '站点ID' }) siteId: number;
  @Column({ comment: '会员ID' }) memberId: number;
  @Column({
    comment: '登录方式',
    length: 30,
    default: 'password',
    dict: ['密码', '短信', 'OAuth'],
  })
  provider: string;
  @Column({ comment: '第三方标识', length: 200 }) identifier: string;
  @Column({ comment: '扩展数据', type: 'json', nullable: true }) data: any;
}
