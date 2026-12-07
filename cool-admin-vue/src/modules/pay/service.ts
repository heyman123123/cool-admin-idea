import { BaseService } from '/@/cool';

/**
 * 支付中台后端服务（不经 eps 代码生成，直接按前缀构造，保证新模块即可用）
 * namespace 不带前导斜杠，最终拼接为 {baseUrl}/admin/pay/xxx
 */
const api = (ns: string) => new BaseService(`admin/pay/${ns}`);

export const payApi = {
	dashboard: api('dashboard'),
	channel: api('channel'),
	currency: api('currency'),
	account: api('account'),
	order: api('order'),
	withdraw: api('withdraw'),
	splitRule: api('split-rule'),
	settlement: api('settlement'),
	recon: api('recon'),
	risk: api('risk'),
	audit: api('audit'),
	blacklist: api('blacklist'),
	apiKey: api('api-key')
};

export default payApi;
