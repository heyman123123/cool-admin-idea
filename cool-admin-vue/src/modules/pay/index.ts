import { payApi } from './service';

/**
 * 支付中台前端对外 hook
 */
export function usePay() {
	return {
		api: payApi
	};
}

export default usePay;
