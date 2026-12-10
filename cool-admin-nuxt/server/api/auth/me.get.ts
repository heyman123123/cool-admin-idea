import { getMember, safeMember } from '../../utils/auth';
import { resolveSite } from '../../utils/site';

export default defineEventHandler(async (event) => {
  const site = await resolveSite(event);
  const member = await getMember(event, site);
  if (!member) {
    throw createError({
      statusCode: 401,
      statusMessage: tServer(event, 'auth.sessionExpired', '登录已失效'),
    });
  }
  return { member: safeMember(member), siteId: site.id };
});
