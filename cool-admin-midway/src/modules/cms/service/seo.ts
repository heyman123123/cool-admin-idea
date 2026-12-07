import { Provide } from '@midwayjs/core';
import { BaseService } from '@cool-midway/core';

/**
 * SEO 三级合并纯函数：站点默认 < 栏目 < 文章
 * 仅当上层字段有值（非 null/undefined/空串）时覆盖下层。
 */
export function mergeSeo(...layers: any[]): any {
  const out: any = {};
  for (const layer of layers) {
    if (!layer || typeof layer !== 'object') {
      continue;
    }
    for (const key of Object.keys(layer)) {
      const v = layer[key];
      if (v === null || v === undefined || v === '') {
        continue;
      }
      out[key] = v;
    }
  }
  return out;
}

/**
 * CMS SEO 服务（对外暴露 mergeSeo）
 */
@Provide()
export class CmsSeoService extends BaseService {
  mergeSeo(...layers: any[]): any {
    return mergeSeo(...layers);
  }
}
