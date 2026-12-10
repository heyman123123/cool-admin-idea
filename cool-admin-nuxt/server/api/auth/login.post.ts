import { backendRequest } from '../../utils/backend';
import { resolveSite } from '../../utils/site';
import {
  safeMember,
  setAuthCookies,
  type AuthTokens,
  type SaasMember,
} from '../../utils/auth';

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const identifier = String(body?.identifier || '').trim();
  const password = String(body?.password || '');
  if (!identifier || !password) {
    throw createError({
      statusCode: 400,
      statusMessage: tServer(event, 'auth.missingCredentials', '请输入账号和密码'),
    });
  }
  const site = await resolveSite(event);
  const result = await backendRequest<AuthTokens & { member: SaasMember }>(
    event,
    '/app/saas/auth/login',
    { method: 'POST', body: { siteId: site.id, identifier, password } }
  );
  if (!result.ok || !result.data) {
    // 统一文案，不区分账号不存在 / 密码错误
    throw createError({
      statusCode: result.status === 502 ? 503 : 401,
      statusMessage: tServer(event, 'auth.wrongCredentials', '账号或密码错误'),
    });
  }
  setAuthCookies(event, result.data);
  return { member: safeMember(result.data.member) };
});
