/**
 * 支付中台前端公共字典与格式化
 */
export type TagType = 'info' | 'success' | 'warning' | 'danger' | 'primary';

interface DictItem {
	label: string;
	type: TagType;
}

// 订单状态
export const orderStatus: Record<number, DictItem> = {
	1: { label: '待支付', type: 'warning' },
	2: { label: '处理中', type: 'primary' },
	3: { label: '成功', type: 'success' },
	4: { label: '失败', type: 'danger' },
	5: { label: '已关闭', type: 'info' }
};

// 提现状态
export const withdrawStatus: Record<number, DictItem> = {
	2: { label: '处理中', type: 'primary' },
	3: { label: '成功', type: 'success' },
	4: { label: '失败', type: 'danger' },
	5: { label: '已关闭', type: 'info' }
};

// 审核状态
export const reviewStatus: Record<number, DictItem> = {
	1: { label: '待审核', type: 'warning' },
	2: { label: '已通过', type: 'success' },
	3: { label: '已驳回', type: 'danger' }
};

// 结算状态
export const settlementStatus: Record<number, DictItem> = {
	1: { label: '待结算', type: 'warning' },
	2: { label: '结算中', type: 'primary' },
	3: { label: '已结算', type: 'success' }
};

// 对账批次状态
export const reconStatus: Record<number, DictItem> = {
	1: { label: '拉单中', type: 'info' },
	2: { label: '已匹配', type: 'success' },
	3: { label: '有差异', type: 'warning' },
	4: { label: '已完成', type: 'primary' }
};

// 差错类型
export const diffType: Record<number, DictItem> = {
	1: { label: '内部有渠道无', type: 'danger' },
	2: { label: '渠道有内部无', type: 'warning' },
	3: { label: '金额不一致', type: 'danger' }
};

// 差错处理状态
export const diffHandleStatus: Record<number, DictItem> = {
	1: { label: '待处理', type: 'warning' },
	2: { label: '已补单', type: 'success' },
	3: { label: '已冲正', type: 'primary' },
	4: { label: '已挂账', type: 'info' }
};

// 账户类型
export const accountType: Record<number, DictItem> = {
	1: { label: '用户可用', type: 'success' },
	2: { label: '用户冻结', type: 'warning' },
	3: { label: '渠道在途', type: 'info' },
	4: { label: '费用收入', type: 'primary' },
	5: { label: '分账应付', type: 'warning' },
	6: { label: '结算待付', type: 'info' },
	7: { label: '平台自有', type: 'primary' }
};

/**
 * 分账方式：1 比例(bp) 2 固定额(最小单位)
 */
export const splitMethod: Record<number, DictItem> = {
	1: { label: '比例', type: 'primary' },
	2: { label: '固定额', type: 'info' }
};

/**
 * 状态字典 Map → cl-table/cl-select 可用的数组
 */
export function dictArray(map: Record<number, DictItem>) {
	return Object.entries(map).map(([value, item]) => ({
		label: item.label,
		value: Number(value),
		type: item.type
	}));
}

/**
 * 最小单位金额（字符串）→ 展示金额（带千分位）
 */
export function formatMoney(value?: string | number, decimals = 2): string {
	if (value === undefined || value === null || value === '') return '-';
	try {
		const minor = BigInt(String(value));
		const neg = minor < BigInt(0);
		const abs = neg ? -minor : minor;
		const base = BigInt(10) ** BigInt(decimals);
		const int = abs / base;
		let frac = (abs % base).toString();
		if (decimals > 0) frac = frac.padStart(decimals, '0');
		const intStr = int.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
		return `${neg ? '-' : ''}${intStr}${decimals > 0 ? '.' + frac : ''}`;
	} catch {
		return String(value);
	}
}
