import { type ModuleConfig } from '/@/cool';

export default (): ModuleConfig => {
	return {
		name: '支付中台',
		label: '支付中台',
		description: '统一支付网关：渠道、订单、分账、结算、对账、风控',
		order: 3
	};
};
