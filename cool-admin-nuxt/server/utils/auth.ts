import { backendRequest } from './backend';
import type { SiteInfo } from './site';

export interface SaasMember {
  id: number;
  siteId: number;
  username: string;
  phone?: string | null;
  email?: string | null;
  nickname?: string | null;
  profile?: Record<string, any>;
  status: number;
  lastLoginTime?: string | null;
  createTime?: string | null;
  updateTime?: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn?: number;
  refreshExpiresIn?: number;
}

export const ACCESS_COOKIE = 'saas_access';
export const REFRESH_COOKIE = 'saas_refresh';
const ACCESS_MAX_AGE = 2 * 3600;
const REFRESH_MAX_AGE = 7 * 24 * 3600;

function cookieOptions(event: any, maxAge: number) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: Boolean(useRuntimeConfig(event).cookieSecure),
    maxAge,
  };
}

export function setAuthCookies(event: any, tokens: AuthTokens): void {
  setCookie(event, ACCESS_COOKIE, tokens.accessToken, cookieOptions(event, ACCESS_MAX_AGE));
  setCookie(event, REFRESH_COOKIE, tokens.refreshToken, cookieOptions(event, REFRESH_MAX_AGE));
}

export function clearAuthCookies(event: any): void {
  deleteCookie(event, ACCESS_COOKIE, { path: '/' });
  deleteCookie(event, REFRESH_COOKIE, { path: '/' });
}

async function requestMe(
  event: any,
  site: SiteInfo,
  accessToken: string
) {
  return backendRequest<SaasMember>(event, '/app/saas/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'x-site-id': String(site.id),
    },
  });
}

/**
 * 把响应上的 Set-Cookie 同步回请求 cookie，保证同一页面渲染期间后续 SSR 子请求
 * 使用续期后的新 token（h3 的 fetchWithEvent 每次调用都会读取请求头）。
 */
function syncRequestCookies(event: any): void {
  const raw = event?.node?.res?.getHeader?.('set-cookie');
  if (!raw) return;
  const lines = Array.isArray(raw) ? raw : [String(raw)];
  const jar = new Map<string, string>();
  for (const pair of String(event?.node?.req?.headers?.cookie || '').split(';')) {
    const index = pair.indexOf('=');
    if (index > 0) jar.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
  }
  for (const line of lines) {
    const [pair] = String(line).split(';');
    const index = pair.indexOf('=');
    if (index <= 0) continue;
    const name = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (!value || /(?:^|;)\s*max-age=0(?:;|$)/i.test(String(line))) jar.delete(name);
    else jar.set(name, value);
  }
  if (event?.node?.req?.headers) {
    event.node.req.headers.cookie = [...jar]
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }
}

/** 用 refresh 换新 token；成功返回新 token（已写 cookie），失败清 cookie 并返回 null。 */
export async function refreshSession(
  event: any,
  site: SiteInfo
): Promise<AuthTokens | null> {
  const refreshToken = getCookie(event, REFRESH_COOKIE);
  if (!refreshToken) return null;
  const result = await backendRequest<AuthTokens & { member: SaasMember }>(
    event,
    '/app/saas/auth/refresh',
    { method: 'POST', body: { refreshToken, siteId: site.id } }
  );
  if (!result.ok || !result.data || !result.data.accessToken) {
    clearAuthCookies(event);
    syncRequestCookies(event);
    return null;
  }
  setAuthCookies(event, result.data);
  syncRequestCookies(event);
  return result.data;
}

/** 读取登录态：access 失效时用 refresh 静默续期，失败即清 cookie。 */
export async function getMember(
  event: any,
  site: SiteInfo
): Promise<SaasMember | null> {
  if (event.context.__member) return event.context.__member as SaasMember;
  const accessToken = getCookie(event, ACCESS_COOKIE);
  if (!accessToken) return null;
  let result = await requestMe(event, site, accessToken);
  if (!result.ok) {
    // 续期后必须直接用返回的新 access，不能回头读请求里的旧 cookie
    const tokens = await refreshSession(event, site);
    if (!tokens) return null;
    result = await requestMe(event, site, tokens.accessToken);
    if (!result.ok || !result.data) {
      clearAuthCookies(event);
      syncRequestCookies(event);
      return null;
    }
  }
  const member = result.data as SaasMember;
  if (!member || member.id === undefined) return null;
  event.context.__member = member;
  return member;
}

export async function requireMember(
  event: any,
  site: SiteInfo
): Promise<SaasMember> {
  const member = await getMember(event, site);
  if (!member) {
    throw createError({ statusCode: 401, statusMessage: '登录已失效' });
  }
  return member;
}

export function safeMember(member: SaasMember | null): SaasMember | null {
  if (!member) return null;
  const { id, siteId, username, phone, email, nickname, profile, status, lastLoginTime, createTime } = member;
  return { id, siteId, username, phone, email, nickname, profile, status, lastLoginTime, createTime };
}
