/** 密码规则以后端为唯一权威，这里只做即时反馈；文案走 i18n，避免前后端各写一份中文。 */
export const PASSWORD_RULE_KEY = 'auth.passwordRule';
export const PASSWORD_MIN_LENGTH = 8;

const STRENGTH_KEYS = [
  'auth.strengthWeakest',
  'auth.strengthWeak',
  'auth.strengthMedium',
  'auth.strengthStrong',
  'auth.strengthStrongest',
];

/** 返回 i18n key（而不是中文句子），由调用方用 t() 渲染 */
export function validatePassword(password: string): string | null {
  if (!password || password.length < PASSWORD_MIN_LENGTH) return PASSWORD_RULE_KEY;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return PASSWORD_RULE_KEY;
  return null;
}

export function passwordStrength(password: string): {
  level: number;
  key: string | null;
} {
  if (!password) return { level: 0, key: null };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const level = Math.min(4, score);
  return { level, key: STRENGTH_KEYS[level] };
}