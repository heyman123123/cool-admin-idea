/** 密码规则以后端为唯一权威，这里只做即时反馈，文案与后端保持一致。 */
export const PASSWORD_RULE = '密码长度至少 8 位，且同时包含字母和数字'
export const PASSWORD_MIN_LENGTH = 8

export function validatePassword(password: string): string | null {
  if (!password || password.length < PASSWORD_MIN_LENGTH) return PASSWORD_RULE
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return PASSWORD_RULE
  return null
}

export function passwordStrength(password: string): { level: number; label: string } {
  if (!password) return { level: 0, label: '未填写' }
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  const level = Math.min(4, score)
  const labels = ['很弱', '弱', '中', '强', '很强']
  return { level, label: labels[level] }
}
