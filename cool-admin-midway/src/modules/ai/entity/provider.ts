import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 厂商
 */
@Entity('ai_provider')
export class AiProviderEntity extends BaseEntity {
  @Column({ comment: '厂商名称', length: 100 })
  name: string;

  @Index()
  @Column({ comment: '唯一标识', length: 50 })
  code: string;

  @Column({
    comment: '协议',
    type: 'varchar',
    length: 20,
    dict: ['openai', 'azure', 'custom'],
    default: 0,
  })
  protocol: string;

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
