export function formatDate(value?: string | null): string {
  if (!value) return '';
  const text = String(value).replace('T', ' ').slice(0, 16);
  return text;
}

export function maskPhone(phone?: string | null): string {
  const value = String(phone || '');
  if (value.length < 7) return value;
  return `${value.slice(0, 3)}****${value.slice(-4)}`;
}

export function maskEmail(email?: string | null): string {
  const value = String(email || '');
  const at = value.indexOf('@');
  if (at <= 0) return value;
  const name = value.slice(0, at);
  const head = name.slice(0, 1);
  const tail = name.length > 2 ? '*' : '';
  return `${head}${tail}***${value.slice(at)}`;
}

export function safeInternalPath(value: unknown, fallback = '/account'): string {
  const path = String(value || '');
  if (!path.startsWith('/') || path.startsWith('//')) return fallback;
  return path;
}
