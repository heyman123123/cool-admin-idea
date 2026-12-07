/** 统一订单状态（归一后，与渠道无关） */
export type CanonicalStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CLOSED';

/** 创建收银台结果 */
export interface CreateCheckoutInput {
  orderNo: string;
  amount: string; // 最小单位
  currency: string;
  subject?: string;
  notifyUrl: string;
  returnUrl?: string;
}

export interface CreateCheckoutResult {
  checkoutUrl?: string;
  channelOrderNo?: string;
  raw?: any;
}

/** 渠道订单查询结果 */
export interface ChannelOrderResult {
  channelOrderNo: string;
  status: CanonicalStatus;
  amount: string;
  currency: string;
  paidAt?: number;
  raw?: any;
}

/** 出款结果 */
export interface PayoutResult {
  channelPayoutNo?: string;
  status: CanonicalStatus;
  raw?: any;
}

/**
 * 渠道适配器统一接口：新增渠道=新增一个 Adapter + 改 pay_channel 配置，核心账务 0 行改动（AC-5）。
 */
export interface ChannelAdapter {
  /** 渠道编码，与 pay_channel.code 对应 */
  readonly code: string;

  /** 创建收银台/下单 */
  createCheckout(
    input: CreateCheckoutInput,
    cfg: ChannelConfig
  ): Promise<CreateCheckoutResult>;

  /** 主动查单（以主动查询为准，不轻信回调） */
  queryOrder(
    channelOrderNo: string,
    orderNo: string,
    cfg: ChannelConfig
  ): Promise<ChannelOrderResult>;

  /** 验签回调 */
  verifyCallback(
    rawBody: string,
    headers: Record<string, any>,
    cfg: ChannelConfig
  ): boolean;

  /** 解析回调为统一结果 */
  parseCallback(
    rawBody: string,
    cfg: ChannelConfig
  ): Promise<ChannelOrderResult & { eventId?: string }>;

  /** 出款（提现打款） */
  payout(
    input: {
      withdrawNo: string;
      channelOrderNo?: string;
      amount: string;
      currency: string;
      accountInfo?: any;
    },
    cfg: ChannelConfig
  ): Promise<PayoutResult>;
}

/** 从 pay_channel 解析出的配置 */
export interface ChannelConfig {
  channelId: number;
  code: string;
  name?: string;
  /** 通道配置（JSON） */
  extraConfig: Record<string, any>;
  /** 密钥配置（JSON，AES 解密后） */
  secretConfig: Record<string, any>;
  supportCurrency?: string[];
  feeConfig?: { rateBp?: number; fixedMinor?: string };
}
