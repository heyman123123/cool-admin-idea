import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';

// 优先读取项目根目录 .env（本地开发）；线上由进程环境变量注入
loadEnv({ path: resolve(process.cwd(), '.env') });

function env(key: string, fallback = '') {
  const value = process.env[key];
  return value === undefined || value === '' ? fallback : value;
}

function envNumber(key: string, fallback: number) {
  const raw = process.env[key];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : fallback;
}

/** MySQL 连接（与 docker-compose / .env 对齐） */
export const dbEnv = {
  host: env('DB_HOST', '127.0.0.1'),
  port: envNumber('DB_PORT', 3306),
  username: env('DB_USERNAME', 'cool'),
  password: env('DB_PASSWORD', '123456'),
  database: env('DB_DATABASE', 'cool'),
};

/** Redis 连接 */
export const redisEnv = {
  host: env('REDIS_HOST', '127.0.0.1'),
  port: envNumber('REDIS_PORT', 6379),
  password: env('REDIS_PASSWORD', ''),
  db: envNumber('REDIS_DB', 0),
};
