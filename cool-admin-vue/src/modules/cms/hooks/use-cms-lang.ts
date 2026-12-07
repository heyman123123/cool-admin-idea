import { computed } from 'vue';
import { useDict } from '/$/dict';

/**
 * 语言选项（来自系统字典 cms_lang）
 *
 * 单一来源：文章 / 栏目 / 站点三处共用，杜绝复制硬编码 langOptions。
 * 字典由 useDict 缓存（登录后已 refresh），字典刷新后这里的 computed 自动重算。
 */
export interface CmsLangOption {
	label: string;
	value: string;
}

export function useCmsLang() {
	const { dict } = useDict();

	// 原始字典项（已按 orderNum 排序）
	const dictItems = dict.get('cms_lang');

	// 映射为 el-select / tab 可用的 { label, value }
	const langOptions = computed<CmsLangOption[]>(() => {
		const rows = (dictItems.value || []) as Dict.Item[];
		return rows
			.filter(e => e !== undefined && e !== null)
			.map(d => ({
				label: String((d as any).label ?? (d as any).name ?? ''),
				value: String((d as any).value ?? (d as any).id ?? '')
			}))
			.filter(o => o.value !== '');
	});

	const langCodes = computed<string[]>(() => langOptions.value.map(o => o.value));

	// 字典未配置 / 全部停用 → true，页面据此展示兜底提示
	const isEmpty = computed<boolean>(() => langOptions.value.length === 0);

	/**
	 * 兜底语言列表：优先站点已启用语言，其次字典首项，最后 zh-cn。
	 * 保证首屏可用，避免空 langs 导致编辑器 / 保存卡死。
	 */
	function fallbackOf(siteLangs?: string[]): string[] {
		const arr = (siteLangs || []).filter(Boolean);
		if (arr.length > 0) {
			return arr;
		}
		const codes = langCodes.value;
		if (codes.length > 0) {
			return [codes[0]];
		}
		return ['zh-cn'];
	}

	return { langOptions, langCodes, isEmpty, fallbackOf };
}
