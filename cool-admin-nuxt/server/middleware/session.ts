import { ACCESS_COOKIE, refreshSession } from '../utils/auth';
import { resolveSite } from '../utils/site';

const SKIP_PREFIX = ['/api/', '/_nuxt', '/__nuxt', '/_ipx'];

/** 解析 JWT exp；无法解析按过期处理。 */
function accessExpired(token: string, skewSeconds = 30): boolean {
  const payload = token.split('.')[1];
  if (!payload) return true;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const data = JSON.parse(atob(padded));
    if (typeof data?.exp !== 'number') return true;
    return data.exp * 1000 <= Date.now() + skewSeconds * 1000;
  } catch {
    return true;
  }
}

/**
 * 页面请求的静默续期：access 过期时在页面响应上换新 cookie，
 * 并把新 cookie 同步进请求头，让同一次渲染里的 /api/auth/me 等子请求复用新 token。
 */
export default defineEventHandler(async (event) => {
  const pathname = (event.path || '/').split('?')[0];
  if (SKIP_PREFIX.some((prefix) => pathname.startsWith(prefix))) return;
  const method = (event.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return;

  const access = getCookie(event, ACCESS_COOKIE);
  if (!access || !accessExpired(access)) return;

  try {
    const site = await resolveSite(event);
    await refreshSession(event, site);
  } catch {
    // 站点/后端异常不阻断页面渲染，登录态由后续 /api/auth/me 判定
  }
});
