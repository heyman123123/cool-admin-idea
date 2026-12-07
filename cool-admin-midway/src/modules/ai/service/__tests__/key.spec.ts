import { AiKeyService } from '../key';
import { AiCryptoService } from '../crypto';
import { AiGatewayError } from '../../utils/openai-error';

/**
 * 平台 Key 服务单测（T3）
 * - 用内存 fake Repository 替代 TypeORM，注入真实 AiCryptoService（只用到 sha256/genPlatformKey，无需 AI_SECRET）
 * - 覆盖：生成只存 hash、校验（有效/禁用/过期）、权限（模型/IP/配额）、重置旧 Key 失效、停用
 */

/** 内存版仓储：支持 findOne/findOneBy/create/save/update */
function makeRepo() {
  let seq = 100;
  const store: any[] = [];
  return {
    store,
    async findOne(opt: any) {
      const where = opt?.where || {};
      return (
        store.find(row => Object.keys(where).every(k => row[k] === where[k])) ||
        null
      );
    },
    async findOneBy(where: any) {
      return (
        store.find(row =>
          Object.keys(where || {}).every(k => row[k] === where[k])
        ) || null
      );
    },
    create(data: any) {
      return { ...data };
    },
    async save(data: any) {
      if (!data.id) {
        data.id = ++seq;
        store.push(data);
      } else {
        const idx = store.findIndex(row => row.id === data.id);
        if (idx >= 0) store[idx] = data;
      }
      return data;
    },
    async update(id: number, patch: any) {
      const row = store.find(r => r.id === id);
      if (row) Object.assign(row, patch);
      return { affected: row ? 1 : 0 };
    },
  };
}

function buildService() {
  const svc = new AiKeyService();
  const crypto = new AiCryptoService();
  (svc as any).crypto = crypto;
  (svc as any).apikeyEntity = makeRepo();
  (svc as any).memberEntity = makeRepo();
  (svc as any).sysUserEntity = makeRepo();
  return { svc, crypto, apikeyRepo: (svc as any).apikeyEntity };
}

/** 断言抛出的是指定错误码的 AiGatewayError */
async function expectGatewayError(
  fn: () => Promise<any>,
  code: string,
  status: number
) {
  try {
    await fn();
  } catch (e) {
    expect(e).toBeInstanceOf(AiGatewayError);
    expect((e as AiGatewayError).code).toBe(code);
    expect((e as AiGatewayError).httpStatus).toBe(status);
    return;
  }
  throw new Error(`预期抛出 ${code}，实际未抛错`);
}

describe('AiKeyService · 生成与安全存储（AC-9）', () => {
  it('create 返回明文 sk-，库中只存 keyHash + keyPrefix', async () => {
    const { svc, crypto, apikeyRepo } = buildService();
    const { id, plainKey } = await svc.create({ teamId: 1, name: '测试Key' });

    expect(id).toBeGreaterThan(0);
    expect(plainKey).toMatch(/^sk-[0-9a-f]{32}$/);

    const rows = apikeyRepo.store;
    expect(rows.length).toBe(1);
    const row = rows[0];
    expect(row.keyHash).toBe(crypto.sha256(plainKey));
    expect(row.keyPrefix).toBe(plainKey.slice(0, 8));
    expect(row.status).toBe(1);
    // 明文绝不落库
    expect(JSON.stringify(row)).not.toContain(plainKey);
    expect(row.plainKey).toBeUndefined();
  });

  it('create 缺少 teamId / name 抛错', async () => {
    const { svc } = buildService();
    await expect(svc.create({ name: 'x' })).rejects.toThrow('teamId');
    await expect(svc.create({ teamId: 1 })).rejects.toThrow('name');
  });
});

describe('AiKeyService · 校验（AC-6）', () => {
  it('有效 Key 校验通过并返回实体', async () => {
    const { svc } = buildService();
    const { plainKey } = await svc.create({ teamId: 1, name: 'k' });
    const ak = await svc.verify(plainKey);
    expect(ak.id).toBeGreaterThan(0);
    expect(ak.name).toBe('k');
  });

  it('未知 Key → 401 AI_INVALID_KEY', async () => {
    const { svc } = buildService();
    await svc.create({ teamId: 1, name: 'k' });
    await expectGatewayError(
      () => svc.verify('sk-ffffffffffffffffffffffffffffffff'),
      'AI_INVALID_KEY',
      401
    );
  });

  it('停用 Key → 401', async () => {
    const { svc } = buildService();
    const { id, plainKey } = await svc.create({ teamId: 1, name: 'k' });
    await svc.setStatus(id, 0);
    await expectGatewayError(() => svc.verify(plainKey), 'AI_INVALID_KEY', 401);
  });

  it('已过期 Key → 401', async () => {
    const { svc } = buildService();
    const { plainKey } = await svc.create({
      teamId: 1,
      name: 'k',
      expiresAt: '2000-01-01',
    });
    await expectGatewayError(() => svc.verify(plainKey), 'AI_INVALID_KEY', 401);
  });
});

describe('AiKeyService · 权限（AC-2）', () => {
  it('allowedModels 未命中 → 403；命中放行', async () => {
    const { svc } = buildService();
    const { plainKey } = await svc.create({
      teamId: 1,
      name: 'k',
      allowedModels: ['gpt-4o'],
    });
    const ak = await svc.verify(plainKey);
    await svc.checkPermission(ak, 'gpt-4o', '1.1.1.1');
    await expectGatewayError(
      () => svc.checkPermission(ak, 'deepseek-chat', '1.1.1.1'),
      'AI_NO_PERMISSION',
      403
    );
  });

  it('IP 白名单：精确 / CIDR 放行，越界 403', async () => {
    const { svc } = buildService();
    const exact = await svc.create({
      teamId: 1,
      name: 'k1',
      ipWhitelist: '10.0.0.5',
    });
    const ak1 = await svc.verify(exact.plainKey);
    await svc.checkPermission(ak1, '', '10.0.0.5');
    await expectGatewayError(
      () => svc.checkPermission(ak1, '', '10.0.0.6'),
      'AI_NO_PERMISSION',
      403
    );

    const cidr = await svc.create({
      teamId: 1,
      name: 'k2',
      ipWhitelist: '192.168.1.0/24',
    });
    const ak2 = await svc.verify(cidr.plainKey);
    await svc.checkPermission(ak2, '', '192.168.1.200');
    await expectGatewayError(
      () => svc.checkPermission(ak2, '', '192.168.2.1'),
      'AI_NO_PERMISSION',
      403
    );
  });

  it('token 配额用尽 → 403', async () => {
    const { svc, apikeyRepo } = buildService();
    const { id, plainKey } = await svc.create({
      teamId: 1,
      name: 'k',
      tokenQuota: 1000,
    });
    const ak = await svc.verify(plainKey);
    await svc.checkPermission(ak, '', '');
    // 模拟已用满配额
    (apikeyRepo.store.find(r => r.id === id) as any).usedTokens = 1000;
    await expectGatewayError(
      () => svc.checkPermission(ak, '', ''),
      'AI_NO_PERMISSION',
      403
    );
  });
});

describe('AiKeyService · 重置（AC-9）', () => {
  it('regenerate 后旧 Key 失效、新 Key 可用', async () => {
    const { svc } = buildService();
    const { id, plainKey: oldKey } = await svc.create({ teamId: 1, name: 'k' });
    const { plainKey: newKey } = await svc.regenerate(id);

    expect(newKey).not.toBe(oldKey);
    await expectGatewayError(() => svc.verify(oldKey), 'AI_INVALID_KEY', 401);
    const ak = await svc.verify(newKey);
    expect(ak.id).toBe(id);
  });

  it('setStatus 非法状态抛错', async () => {
    const { svc } = buildService();
    const { id } = await svc.create({ teamId: 1, name: 'k' });
    await expect(svc.setStatus(id, 9)).rejects.toThrow('非法状态');
  });
});
