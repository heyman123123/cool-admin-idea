import { BaseService } from '/@/cool';

/**
 * AI 中台前端公共入口
 * 后端 eps 尚未生成 ai 命名空间，这里用 BaseService 按后台路径构造 CRUD 服务：
 *   useAiService('channel') => /admin/ai/channel  (page/list/info/add/update/delete)
 * 自定义动作统一走 useCool().service.request({ url: '/admin/ai/...' })，与后端 controller 一一对应。
 */
export function useAiService(name: string) {
	return new BaseService(`/admin/ai/${name}`);
}

/** 拉取某个 AI 资源的全量列表（下拉选项用）。BaseService.list 的 eps 返回类型是 AxiosResponse，这里归一到数组 */
export async function fetchAiList(name: string, params: any = {}): Promise<any[]> {
	const res: any = await useAiService(name).list(params);
	return Array.isArray(res) ? res : res?.list || [];
}

/** 统一出口（保留扩展位，供页面共享能力） */
export function useAi() {
	return {
		service: useAiService,
		list: fetchAiList
	};
}

/** 状态标签选项（带语义色类型） */
export type AiOptionType = 'success' | 'warning' | 'danger' | 'info' | 'primary';

export interface AiStatusOption {
	label: string;
	value: any;
	type?: AiOptionType;
}

/** 厂商协议 */
export const protocolOptions: AiStatusOption[] = [
	{ label: 'OpenAI', value: 'openai' },
	{ label: 'Azure', value: 'azure' },
	{ label: '自定义', value: 'custom' }
];

/** 通用启/停 */
export const statusOptions: AiStatusOption[] = [
	{ label: '停用', value: 0, type: 'info' },
	{ label: '启用', value: 1, type: 'success' }
];

/** 渠道状态：停用 / 正常 / 异常 / 熔断中 */
export const channelStatusOptions: AiStatusOption[] = [
	{ label: '停用', value: 0, type: 'info' },
	{ label: '正常', value: 1, type: 'success' },
	{ label: '异常', value: 2, type: 'danger' },
	{ label: '熔断中', value: 3, type: 'warning' }
];

/** 平台 Key 状态：停用 / 正常 / 已过期 */
export const apiKeyStatusOptions: AiStatusOption[] = [
	{ label: '停用', value: 0, type: 'info' },
	{ label: '正常', value: 1, type: 'success' },
	{ label: '已过期', value: 2, type: 'danger' }
];

/** 模型能力 */
export const capabilityOptions: AiStatusOption[] = [
	{ label: '对话 chat', value: 'chat' },
	{ label: '向量 embedding', value: 'embedding' },
	{ label: '视觉 vision', value: 'vision' },
	{ label: '图像 image', value: 'image' },
	{ label: '语音转写 asr', value: 'asr' },
	{ label: '语音合成 tts', value: 'tts' }
];

/** 选路策略 */
export const strategyOptions: AiStatusOption[] = [
	{ label: '优先级 priority', value: 'priority' },
	{ label: '加权轮询 weighted', value: 'weighted' },
	{ label: '最快响应 fastest', value: 'fastest' },
	{ label: '随机 random', value: 'random' }
];

/** 是 / 否 */
export const yesNoOptions: AiStatusOption[] = [
	{ label: '否', value: 0 },
	{ label: '是', value: 1 }
];

/** 日志状态：失败 / 成功 */
export const logStatusOptions: AiStatusOption[] = [
	{ label: '失败', value: 0, type: 'danger' },
	{ label: '成功', value: 1, type: 'success' }
];

/** 数字千分位格式化 */
export function formatNumber(n: any) {
	const v = Number(n);
	if (!isFinite(v)) return '-';
	return v.toLocaleString('zh-CN');
}

/** 安全 JSON 解析（后端 text 字段可能是字符串或已是数组） */
export function parseJson<T = any>(val: any, fallback: T): T {
	if (val === null || val === undefined || val === '') return fallback;
	if (typeof val !== 'string') return val as T;
	try {
		return JSON.parse(val) as T;
	} catch {
		return fallback;
	}
}
