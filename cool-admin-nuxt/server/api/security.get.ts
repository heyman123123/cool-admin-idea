import { backendRequest } from '../utils/backend';
import { getGuardStats } from '../utils/cache';

/**
 * 只读可观测端点：Nitro 层回源/命中/429/404 计数 + 后端防刷统计。
 */
export default defineEventHandler(async (event) => {
  const backend = await backendRequest(event, '/open/cms/security');
  return {
    nitro: getGuardStats(),
    backend: backend.ok ? backend.data : null,
  };
});
