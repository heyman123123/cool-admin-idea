import { backendRequest } from '../../utils/backend';
import { clearAuthCookies, REFRESH_COOKIE } from '../../utils/auth';

export default defineEventHandler(async (event) => {
  const refreshToken = getCookie(event, REFRESH_COOKIE);
  if (refreshToken) {
    await backendRequest(event, '/app/saas/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    });
  }
  clearAuthCookies(event);
  return { success: true };
});
