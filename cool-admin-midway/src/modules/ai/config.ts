import { ModuleConfig } from '@cool-midway/core';

/**
 * 模块配置
 */
export default () => {
  return {
    // 模块名称
    name: 'AI 中台',
    // 模块描述
    description:
      '内部统一 AI 网关：多厂商 Key 托管、平台 Key 分发、/v1 原生接口与用量计量',
    // 中间件，只对本模块有效（网关鉴权在 service 层完成，不挂全局中间件，避免污染其它模块）
    middlewares: [],
    // 中间件，全局有效
    globalMiddlewares: [],
    // 模块加载顺序，默认为0，值越大越优先加载；小于 base(10)，确保在 base 之后加载
    order: 5,
  } as ModuleConfig;
};
