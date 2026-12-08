import type { Member } from '~/types';

/** /account 服务端守卫：无有效 cookie 时 302 到登录页。 */
export default defineNuxtRouteMiddleware(async () => {
  const requestFetch = useRequestFetch();
  try {
    const result = await requestFetch<{ member: Member }>('/api/auth/me');
    useState<Member | null>('member', () => null).value = result.member;
  } catch {
    return navigateTo('/login?redirect=%2Faccount', {
      redirectCode: 302,
      replace: true,
    });
  }
});
