import { CoolConfig } from '@cool-midway/core';
import { MidwayConfig } from '@midwayjs/core';
import { redisStore } from 'cache-manager-ioredis-yet';
import { entities } from '../entities';
import { TenantSubscriber } from '../modules/base/db/tenant';
import { dbEnv, redisEnv } from './env';

/**
 * 生产环境 npm run start 读取的配置文件
 */
export default {
  typeorm: {
    dataSource: {
      default: {
        type: 'mysql',
        host: dbEnv.host,
        port: dbEnv.port,
        username: dbEnv.username,
        password: dbEnv.password,
        database: dbEnv.database,
        // 自动建表 注意：线上部署的时候不要使用，有可能导致数据丢失
        synchronize: false,
        // 打印日志
        logging: false,
        // 字符集
        charset: 'utf8mb4',
        // 是否开启缓存
        cache: true,
        // 实体路径
        entities,
        // 订阅者
        subscribers: [TenantSubscriber],
        // 无 TLS 时允许拉取 RSA 公钥（mysql2 默认禁止；生产建议走 TLS）
        extra: {
          allowPublicKeyRetrieval: true,
        },
      },
    },
  },
  // Redis 缓存（连接信息读环境变量）
  cacheManager: {
    clients: {
      default: {
        store: redisStore,
        options: {
          // 覆盖 default 里 CoolCacheStore 的 path，否则 ioredis 会当成 unix socket
          path: null,
          host: redisEnv.host,
          port: redisEnv.port,
          password: redisEnv.password || undefined,
          db: redisEnv.db,
          ttl: 0,
        },
      },
    },
  },
  cool: {
    // 实体与路径，跟生成代码、前端请求、swagger文档相关 注意：线上不建议开启，以免暴露敏感信息
    eps: false,
    // 是否自动导入模块数据库
    initDB: false,
    // 判断是否初始化的方式
    initJudge: 'db',
    // 是否自动导入模块菜单
    initMenu: false,
  } as CoolConfig,
} as MidwayConfig;
