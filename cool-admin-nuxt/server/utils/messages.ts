/**
 * 服务端错误文案多语言。
 * 前端表单会把 statusMessage 直接展示给用户，所以服务端不能只会说中文。
 * 语言按 URL 前缀判断（/en、/ja），与前台 prefix_except_default 策略保持一致。
 */
const DICT: Record<string, { en: string; ja: string }> = {
  'auth.missingCredentials': {
    en: 'Please enter your account and password',
    ja: 'アカウントとパスワードを入力してください',
  },
  'auth.wrongCredentials': {
    en: 'Incorrect account or password',
    ja: 'アカウントまたはパスワードが正しくありません',
  },
  'auth.usernameRequired': {
    en: 'Please enter a username',
    ja: 'ユーザー名を入力してください',
  },
  'auth.phoneOrEmailRequired': {
    en: 'Provide at least a phone number or an email',
    ja: '電話番号かメールのいずれかを入力してください',
  },
  'auth.phoneInvalid': {
    en: 'Invalid phone number',
    ja: '電話番号の形式が正しくありません',
  },
  'auth.emailInvalid': {
    en: 'Invalid email address',
    ja: 'メールアドレスの形式が正しくありません',
  },
  'auth.passwordRule': {
    en: 'At least 8 characters, including letters and digits',
    ja: '8 文字以上で、英字と数字を両方含めてください',
  },
  'auth.sessionExpired': {
    en: 'Your session expired. Please sign in again.',
    ja: 'ログインの有効期限が切れました。もう一度ログインしてください。',
  },
  'auth.currentPasswordRequired': {
    en: 'Please enter your current password',
    ja: '現在のパスワードを入力してください',
  },
  'auth.nicknameRequired': {
    en: 'Nickname cannot be empty',
    ja: 'ニックネームを入力してください',
  },
  'auth.passwordFailed': {
    en: 'Failed to update the password',
    ja: 'パスワードの更新に失敗しました',
  },
  'auth.profileFailed': {
    en: 'Failed to update the profile',
    ja: 'プロフィールの更新に失敗しました',
  },
  'site.notFound': {
    en: 'Site not found or disabled',
    ja: 'サイトが見つからないか停止中です',
  },
  'site.unavailable': {
    en: 'Site service is temporarily unavailable',
    ja: 'サイトサービスが一時的に利用できません',
  },
  'channel.notFound': {
    en: 'Channel not found',
    ja: 'チャンネルが見つかりません',
  },
  'auth.registerFailed': {
    en: 'Registration failed. Please try again later.',
    ja: '登録に失敗しました。後でもう一度お試しください。',
  },
};

export function serverLang(event: any): 'zh-cn' | 'en' | 'ja' {
  const pathname = String(getRequestURL(event).pathname || '/');
  const segment = (pathname.split('/')[1] || '').toLowerCase();
  return segment === 'en' || segment === 'ja' ? segment : 'zh-cn';
}

/** key 命中字典时按语言返回，未命中退回中文原句（后端返回的业务文案） */
export function tServer(event: any, key: string, zh: string): string {
  const lang = serverLang(event);
  if (lang === 'zh-cn') return zh;
  return DICT[key]?.[lang] || zh;
}