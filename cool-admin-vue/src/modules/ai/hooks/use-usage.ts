import { ref } from 'vue';
import { useCool } from '/@/cool';

export interface UsageRequest {
	/** 后台接口地址，如 /admin/ai/report/usage */
	url: string;
	method?: string;
	data?: any;
	params?: any;
}

/**
 * 报表 / 大盘统一拉数：loading + 防抖 + 竞态保护 + 错误态
 * - load(req)      立即请求
 * - schedule(req)  200ms 防抖请求（筛选联动用）
 */
export function useUsage() {
	const { service } = useCool();
	const loading = ref(false);
	const error = ref('');
	const data = ref<any>(null);

	let seq = 0;
	let timer: any = null;

	async function load(req: UsageRequest) {
		const rid = ++seq;
		loading.value = true;
		error.value = '';
		try {
			const res = await service.request({
				url: req.url,
				method: (req.method || 'GET').toUpperCase() as any,
				data: req.data,
				params: req.params
			});
			if (rid === seq) {
				data.value = res;
			}
			return res;
		} catch (e: any) {
			if (rid === seq) {
				error.value = e?.message || '数据加载失败';
			}
			throw e;
		} finally {
			if (rid === seq) {
				loading.value = false;
			}
		}
	}

	function schedule(req: UsageRequest) {
		if (timer) clearTimeout(timer);
		return new Promise((resolve, reject) => {
			timer = setTimeout(() => {
				load(req).then(resolve).catch(reject);
			}, 200);
		});
	}

	return { loading, error, data, load, schedule };
}
