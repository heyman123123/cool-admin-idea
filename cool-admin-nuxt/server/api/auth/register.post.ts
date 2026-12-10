import { backendRequest } from '../../utils/backend';
import { resolveSite } from '../../utils/site';
import {
  safeMember,
  setAuthCookies,
  type AuthTokens,
  type SaasMember,
} from '../../utils/auth';
import { validatePassword } from '../../../utils/password';

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const username = String(body?.username || '').trim();
  const phone = String(body?.phone || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!username) {
    throw createError({
      statusCode: 400,
      statusMessage: tServer(event, 'auth.usernameRequired', '请输入用户名'),
    });
  }
  if (!phone && !email) {
    throw createError({
      statusCode: 400,
      statusMessage: tServer(
        event,
        'auth.phoneOrEmailRequired',
        '手机号与邮箱至少填写一项'
      ),
    });
  }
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
  const site = await resolveSite(event);
  const result = await backendRequest<AuthTokens & { member: SaasMember }>(
    event,
    '/app/saas/auth/register',
    {
      method: 'POST',
      body: {
        siteId: site.id,
        username,
        password,
        phone: phone || undefined,
        email: email || undefined,
        nickname: String(body?.nickname || '').trim() || username,
      },
    }
  );
  if (!result.ok || !result.data) {
    throw createError({
      statusCode: result.status === 502 ? 503 : result.status === 409 ? 409 : 400,
      statusMessage:
        result.message || tServer(event, 'auth.registerFailed', '注册失败，请稍后再试'),
    });
  }
  setAuthCookies(event, result.data);
  return { member: safeMember(result.data.member) };
});
