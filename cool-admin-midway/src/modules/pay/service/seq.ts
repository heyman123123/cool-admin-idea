/** 业务单号生成（本地，无外部依赖） */
export function genNo(prefix: string): string {
  const d = new Date();
  const pad = (n: number, l = 2) => String(n).padStart(l, '0');
  const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(
    d.getDate()
  )}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${pad(
    d.getMilliseconds(),
    3
  )}`;
  const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}${ts}${rnd}`;
}

export function nowStr(): string {
  return new Date().toISOString();
}
