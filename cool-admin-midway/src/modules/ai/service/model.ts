import { Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';
import { InjectEntityModel } from '@midwayjs/typeorm';
import { Repository } from 'typeorm';
import { AiModelEntity } from '../entity/model';

/**
 * AI 对外逻辑模型服务
 *
 * 标准 CRUD 继承 BaseService；额外做 name 唯一校验（对外模型名是契约，必须唯一）。
 */
@Provide()
export class AiModelService extends BaseService {
  @InjectEntityModel(AiModelEntity)
  modelEntity: Repository<AiModelEntity>;

  /**
   * 新增/修改前校验 name 唯一
   * @param data 表单数据（新增/修改）
   * @param type add | update | delete
   */
  async modifyBefore(
    data: any,
    type: 'delete' | 'update' | 'add'
  ): Promise<void> {
    if (type !== 'add' && type !== 'update') {
      return;
    }
    const name = data && data.name ? String(data.name).trim() : '';
    if (!name) {
      return;
    }
    const exist = await this.modelEntity.findOne({ where: { name } });
    if (exist) {
      const id =
        data.id === undefined || data.id === null ? null : Number(data.id);
      if (id === null || Number(exist.id) !== id) {
        throw new CoolCommException(
          `模型名「${name}」已存在，对外模型名必须唯一`
        );
      }
    }
  }
}
