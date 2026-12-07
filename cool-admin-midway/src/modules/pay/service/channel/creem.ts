import { CoolCommException } from '@cool-midway/core';
import {
  CanonicalStatus,
  ChannelAdapter,
  ChannelConfig,
  ChannelOrderResult,
  CreateCheckoutInput,
  CreateCheckoutResult,
  PayoutResult,
} from './base';
import { CryptoUtil } from '../crypto';

/**
 * Creem 状态 → 统一状态映射表（可配置覆盖，状态归一不散落在业务代码里）
 */
export const CREEM_STATUS_MAP: Record<string, CanonicalStatus> = {
  pending: 'PENDING',
  requires_payment: 'PENDING',
  processing: 'PROCESSING',
  paid: 'SUCCESS',
  completed: 'SUCCESS',
  succeeded: 'SUCCESS',
  failed: 'FAILED',
  canceled: 'CLOSED',
  cancelled: 'CLOSED',
  expired: 'CLOSED',
  refunded: 'FAILED',
  refund: 'FAILED',
};

export function mapCreemStatus(raw: string): CanonicalStatus {
  const key = String(raw || '').toLowerCase();
  return CREEM_STATUS_MAP[key] || 'PROCESSING';
}

async function httpJson(
  url: string,
  method: string,
  headers: Record<string, string>,
  body?: any,
  timeoutMs = 15000
): Promise<{ status: number; json: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

/** Creem（creem.io）适配器 */
export class CreemAdapter implements ChannelAdapter {
  readonly code = 'creem';

  private baseUrl(cfg: ChannelConfig): string {
    return (
      cfg.extraConfig?.baseUrl ||
      (cfg.extraConfig?.sandbox
        ? 'https://test-api.creem.io'
        : 'https://api.creem.io')
    );
  }

  private apiHeaders(cfg: ChannelConfig): Record<string, string> {
    const key = cfg.secretConfig?.apiKey;
    if (!key) throw new CoolCommException('Creem 缺少 apiKey 配置');
    return { 'x-api-key': key };
  }

  async createCheckout(
    input: CreateCheckoutInput,
    cfg: ChannelConfig
  ): Promise<CreateCheckoutResult> {
    const url = `${this.baseUrl(cfg)}/v1/checkouts`;
    const { status, json } = await httpJson(url, 'POST', this.apiHeaders(cfg), {
      product_id: cfg.extraConfig?.productId,
      request_id: input.orderNo,
      success_url: input.returnUrl,
      metadata: { orderNo: input.orderNo, notifyUrl: input.notifyUrl },
    });
    if (status < 200 || status >= 300) {
      throw new CoolCommException(
        `Creem 下单失败: ${status} ${JSON.stringify(json)}`
      );
    }
    return {
      checkoutUrl: json?.checkout_url || json?.url,
      channelOrderNo: json?.id,
      raw: json,
    };
  }

  async queryOrder(
    channelOrderNo: string,
    orderNo: string,
    cfg: ChannelConfig
  ): Promise<ChannelOrderResult> {
    // 以 request_id=orderNo 主动查单为准
    const url = `${this.baseUrl(
      cfg
    )}/v1/checkouts?request_id=${encodeURIComponent(orderNo)}`;
    const { status, json } = await httpJson(url, 'GET', this.apiHeaders(cfg));
    if (status < 200 || status >= 300) {
      throw new CoolCommException(`Creem 查单失败: ${status}`);
    }
    const item = Array.isArray(json?.items) ? json.items[0] : json;
    const cno = item?.id || channelOrderNo;
    return {
      channelOrderNo: cno,
      status: mapCreemStatus(item?.status),
      amount: String(item?.amount ?? 0),
      currency: String(
        item?.currency || cfg.extraConfig?.currency || 'USD'
      ).toUpperCase(),
      paidAt: item?.completed_at
        ? new Date(item.completed_at).getTime()
        : undefined,
      raw: item,
    };
  }

  verifyCallback(
    rawBody: string,
    headers: Record<string, any>,
    cfg: ChannelConfig
  ): boolean {
    const secret = cfg.secretConfig?.webhookSecret;
    if (!secret) throw new CoolCommException('Creem 缺少 webhookSecret 配置');
    const sig =
      headers['creem-signature'] ||
      headers['x-creem-signature'] ||
      headers['x-signature'];
    if (!sig) return false;
    const expect = CryptoUtil.hmacSha256(secret, rawBody);
    return CryptoUtil.safeEqual(expect, String(sig));
  }

  async parseCallback(
    rawBody: string,
    cfg: ChannelConfig
  ): Promise<ChannelOrderResult & { eventId?: string }> {
    const body = rawBody ? JSON.parse(rawBody) : {};
    const obj = body?.object || body?.data || body;
    return {
      channelOrderNo: obj?.id,
      status: mapCreemStatus(obj?.status || body?.eventType),
      amount: String(obj?.amount ?? 0),
      currency: String(
        obj?.currency || cfg.extraConfig?.currency || 'USD'
      ).toUpperCase(),
      paidAt: obj?.completed_at
        ? new Date(obj.completed_at).getTime()
        : Date.now(),
      eventId: body?.id || body?.eventId,
      raw: body,
    };
  }

  async payout(
    input: {
      withdrawNo: string;
      channelOrderNo?: string;
      amount: string;
      currency: string;
      accountInfo?: any;
    },
    cfg: ChannelConfig
  ): Promise<PayoutResult> {
    const url = `${this.baseUrl(cfg)}/v1/payouts`;
    const { status, json } = await httpJson(url, 'POST', this.apiHeaders(cfg), {
      request_id: input.withdrawNo,
      amount: input.amount,
      currency: input.currency,
      destination: input.accountInfo,
    });
    if (status < 200 || status >= 300) {
      throw new CoolCommException(`Creem 出款失败: ${status}`);
    }
    return {
      channelPayoutNo: json?.id,
      status: mapCreemStatus(json?.status || 'processing'),
      raw: json,
    };
  }
}
