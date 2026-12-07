import { BaseEntity } from '../../base/entity/base';
import { Column, Entity, Index } from 'typeorm';

/**
 * AI 对外逻辑模型契约
 */
@Entity('ai_model')
export class AiModelEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ comment: '对外模型名（契约）', length: 100 })
  name: string;

  @Column({
    comment: '能力类型',
    type: 'varchar',
    length: 20,
    dict: ['chat', 'embedding', 'vision', 'image', 'asr', 'tts'],
  })
  capability: string;

  @Column({
    comment: '是否对成员开放',
    type: 'tinyint',
    dict: ['否', '是'],
    default: 0,
  })
  isPublic: number;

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
