import { backendRequest } from '../../utils/backend';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  requireMember,
} from '../../utils/auth';
import { resolveSite } from '../../utils/site';
import { validatePassword } from '../../../utils/password';

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const oldPassword = String(body?.oldPassword || '');
  const password = String(body?.password || '');
  const passwordIssue = validatePassword(password);
  if (passwordIssue) {
    throw createError({
      statusCode: 400,
      statusMessage: tServer(
        event,
        passwordIssue,
        '密码长度至少 8 位，且同时包含字母和数字'
      ),
    });
  }
  if (!oldPassword) {
    throw createError({
      statusCode: 400,
      statusMessage: tServer(event, 'auth.currentPasswordRequired', '请输入当前密码'),
    });
  }
  const site = await resolveSite(event);
  await requireMember(event, site);
  const accessToken = getCookie(event, ACCESS_COOKIE);
  if (!accessToken) {
    throw createError({
    statusCode: 401,
    statusMessage: tServer(event, 'auth.sessionExpired', '登录已失效'),
  });
  }
  const result = await backendRequest(event, '/app/saas/password', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'x-site-id': String(site.id),
    },
    body: { oldPassword, password },
  });
  if (!result.ok) {
    if (result.status === 401) {
      clearAuthCookies(event);
      throw createError({
    statusCode: 401,
    statusMessage: tServer(event, 'auth.sessionExpired', '登录已失效'),
  });
    }
    throw createError({
      statusCode: result.status === 502 ? 503 : 400,
      statusMessage: result.message || tServer(event, 'auth.passwordFailed', '密码更新失败'),
    });
  }
  // 后端已吊销该会员全部 refresh 句柄，前端同步清掉 refresh cookie
  deleteCookie(event, REFRESH_COOKIE, { path: '/' });
  return { success: true };
});
