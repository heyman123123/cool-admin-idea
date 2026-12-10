import { backendRequest } from '../../utils/backend';
import {
  ACCESS_COOKIE,
  clearAuthCookies,
  requireMember,
  safeMember,
  type SaasMember,
} from '../../utils/auth';
import { resolveSite } from '../../utils/site';

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const site = await resolveSite(event);
  await requireMember(event, site);
  const accessToken = getCookie(event, ACCESS_COOKIE);
  if (!accessToken) {
    throw createError({
    statusCode: 401,
    statusMessage: tServer(event, 'auth.sessionExpired', '登录已失效'),
  });
  }
  const payload: Record<string, any> = {};
  if (body?.nickname !== undefined) payload.nickname = String(body.nickname).trim();
  if (body?.profile !== undefined) payload.profile = body.profile;
  const result = await backendRequest<SaasMember>(event, '/app/saas/me', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'x-site-id': String(site.id),
    },
    body: payload,
  });
  if (!result.ok || !result.data) {
    if (result.status === 401) {
      clearAuthCookies(event);
      throw createError({
    statusCode: 401,
    statusMessage: tServer(event, 'auth.sessionExpired', '登录已失效'),
  });
    }
    throw createError({
      statusCode: result.status === 502 ? 503 : 400,
      statusMessage: result.message || tServer(event, 'auth.profileFailed', '资料更新失败'),
    });
  }
  return { member: safeMember(result.data) };
});
