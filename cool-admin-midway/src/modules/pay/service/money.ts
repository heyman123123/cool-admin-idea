/**
 * 金额工具：全程 BigInt，禁止浮点。
 * 对外金额单位为「整数最小单位」（如 USD 的分），内部一律字符串传递。
 */

/** 十进制字符串 → 最小单位（"12.34", 2 => "1234"） */
export function toMinor(decimalStr: string, decimals: number): string {
  if (decimalStr === null || decimalStr === undefined || decimalStr === '') {
    throw new Error('金额不能为空');
  }
  const s = String(decimalStr).trim();
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const parts = body.split('.');
  if (parts.length > 2) {
    throw new Error(`金额格式不合法: ${decimalStr}`);
  }
  const intPart = parts[0] || '0';
  let fracPart = parts[1] || '';
  if (!/^\d+$/.test(intPart) || (fracPart && !/^\d+$/.test(fracPart))) {
    throw new Error(`金额格式不合法: ${decimalStr}`);
  }
  if (fracPart.length > decimals) {
    // 超精度：向下截断到币种精度，保证不虚增
    fracPart = fracPart.slice(0, decimals);
  }
  fracPart = fracPart.padEnd(decimals, '0');
  const minor = BigInt(intPart + fracPart);
  return (neg ? -minor : minor).toString();
}

/** 最小单位 → 十进制字符串（"1234", 2 => "12.34"） */
export function fromMinor(minor: string, decimals: number): string {
  const v = BigInt(String(minor));
  const neg = v < BigInt(0);
  const abs = neg ? -v : v;
  const str = abs.toString().padStart(decimals + 1, '0');
  const intPart = str.slice(0, str.length - decimals) || '0';
  const fracPart = decimals > 0 ? str.slice(str.length - decimals) : '';
  const result = fracPart ? `${intPart}.${fracPart}` : intPart;
  return neg ? `-${result}` : result;
}

/** 最小单位 → 千分位展示（"123450", 2 => "1,234.50"） */
export function format(minor: string, decimals: number): string {
  const s = fromMinor(minor, decimals);
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const [intPart, fracPart] = body.split('.');
  const withComma = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + withComma + (fracPart ? `.${fracPart}` : '');
}

/** 手续费 = floor(amount * rateBp / 10000)，余数归平台 */
export function calcFee(amountMinor: string, rateBp: number): string {
  const amt = BigInt(String(amountMinor));
  const rate = BigInt(Math.trunc(rateBp));
  const fee = (amt * rate) / BigInt(10000);
  return fee.toString();
}

/** 求和 */
export function sumMinor(values: string[]): string {
  return values
    .reduce((acc, v) => acc + BigInt(String(v)), BigInt(0))
    .toString();
}
