import { Provide } from '@midwayjs/core';
import { BaseService, CoolCommException } from '@cool-midway/core';

/** 内容模型支持的字段类型 */
export const CMS_FIELD_TYPES = [
  'text',
  'textarea',
  'richtext',
  'number',
  'select',
  'radio',
  'checkbox',
  'date',
  'image',
  'file',
  'switch',
];

/**
 * CMS 内容模型服务
 */
@Provide()
export class CmsModelService extends BaseService {
  /**
   * 校验扩展字段定义
   */
  private validateFields(param: any) {
    const fields = param && param.fields;
    if (fields === null || fields === undefined) {
      return;
    }
    if (!Array.isArray(fields)) {
      throw new CoolCommException('fields 必须是数组');
    }
    const keys = new Set<string>();
    for (const f of fields) {
      if (!f || !f.key || !f.label) {
        throw new CoolCommException('扩展字段必须包含 key 与 label');
      }
      if (!CMS_FIELD_TYPES.includes(f.type)) {
        throw new CoolCommException(
          `不支持的字段类型：${f.type}，可选 ${CMS_FIELD_TYPES.join('/')}`
        );
      }
      if (keys.has(String(f.key))) {
        throw new CoolCommException(`扩展字段 key 重复：${f.key}`);
      }
      keys.add(String(f.key));
    }
  }

  async add(param: any): Promise<any> {
    this.validateFields(param);
    return super.add(param);
  }

  async update(param: any): Promise<void> {
    this.validateFields(param);
    return super.update(param);
  }
}
