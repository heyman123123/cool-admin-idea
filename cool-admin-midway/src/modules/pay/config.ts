import { ModuleConfig } from '@cool-midway/core';

/**
 * 支付中台模块配置
 */
export default () => {
  return {
    // 模块名称
    name: '支付中台',
    // 模块描述
    description:
      '内部统一支付中台：复式记账内核、渠道适配、充值提现分账结算对账风控',
    // 中间件，只对本模块有效（签名/原始报文在对应 controller 上单独挂载，避免污染 admin 接口）
    middlewares: [],
    // 模块加载顺序
    order: 0,
    // 业务参数（可在 base sys param 覆盖，上线前按 Creem 实际能力校准）
    pay: {
      // 分账余数归最高优先级主收款方
      split: {
        remainderToTopPriority: true,
      },
      // 对账：单笔差额 < autoThreshold（最小单位）可自动补记，否则强制人工
      recon: {
        autoThresholdMinor: '5000',
        timezone: 'UTC',
      },
      // 结算周期
      settlement: {
        cycle: 'T+1',
      },
      // 提现：>= manualReviewUsd 强制人工复核
      withdraw: {
        manualReviewMinor: '100000',
      },
      // 渠道熔断：连续失败次数阈值
      channel: {
        circuitBreakerFails: 5,
        circuitBreakerTtl: 60,
      },
      // 冻结/出款参数
      currency: {
        default: 'USD',
        defaultDecimals: 2,
      },
    },
  } as ModuleConfig;
};
