import { AiGatewayService } from '../gateway';
import { AiGatewayError } from '../../utils/openai-error';

/** 构造一个能通过 getHeader/get 的 Koa 风格 ctx */
function makeCtx(over: any = {}): any {
  const headers: any = {
    authorization: 'Bearer sk-test-key',
    ...(over.headers || {}),
  };
  return {
    status: 200,
    body: undefined,
    ip: '1.2.3.4',
    path: '/v1/chat/completions',
    fields: {},
    files: [],
    headers,
    set() {},
    get(name: string) {
      return headers[String(name).toLowerCase()];
    },
    ...over,
  };
}

function model(name: string, extra: any = {}): any {
  return { id: 1, name, capability: 'chat', isPublic: 1, status: 1, ...extra };
}

function ch(id: number, extra: any = {}): any {
  return {
    id,
    status: 1,
    models: '["real-model"]',
    baseUrl: 'https://x/v1',
    ...extra,
  };
}

const usageOk = {
  prompt_tokens: 3,
  completion_tokens: 5,
  total_tokens: 8,
  estimated: false,
};

/** 组装一个注入好全部依赖的网关实例 */
function build(opts: {
  pickSeq: any[][];
  chat?: (c: any, b: any) => Promise<any>;
  chatStream?: (ctx: any, c: any, b: any, onUsage: any) => Promise<any>;
  model?: any;
  models?: any[];
  ak?: any;
}) {
  const svc: any = new AiGatewayService();

  const ak = opts.ak || {
    id: 100,
    teamId: 1,
    memberId: 2,
    allowedModels: null,
    status: 1,
  };

  const pick = jest.fn();
  let i = 0;
  pick.mockImplementation(async () =>
    i < opts.pickSeq.length ? opts.pickSeq[i++] : []
  );

  svc.keyService = {
    verify: jest.fn(async () => ak),
    checkPermission: jest.fn(async () => undefined),
    addUsedTokens: jest.fn(async () => undefined),
    reserveTokens: jest.fn(async () => 0),
    settleTokens: jest.fn(async () => undefined),
  };
  svc.rateLimitService = {
    check: jest.fn(async () => undefined),
    acquire: jest.fn(async () => undefined),
    release: jest.fn(async () => undefined),
  };
  svc.routerService = {
    getRoute: jest.fn(async () => ({ maxRetry: 1, failover: 1 })),
    pick,
    reportSuccess: jest.fn(async () => undefined),
    reportFail: jest.fn(async () => undefined),
  };
  svc.usageService = {
    record: jest.fn(async () => undefined),
  };
  svc.upstreamService = {
    chat: jest.fn(
      opts.chat ||
        (async (c: any) => ({ data: { channel: c.id }, usage: usageOk }))
    ),
    chatStream: jest.fn(
      opts.chatStream || (async () => ({ usage: usageOk, firstTokenMs: 12 }))
    ),
    embedding: jest.fn(),
    image: jest.fn(),
    transcribe: jest.fn(),
  };
  svc.modelEntity = {
    findOne: jest.fn(async () =>
      opts.model !== undefined ? opts.model : model('gpt-4')
    ),
    find: jest.fn(async () => opts.models || []),
  };

  return { svc, ak, pick };
}

describe('AiGatewayService · 兜底与计量', () => {
  it('chat 失败换渠道成功，全程只记一次用量（记在最终成功渠道）', async () => {
    const c2 = ch(2);
    const c1 = ch(1);
    const { svc } = build({
      pickSeq: [[c2], [c1]],
      chat: async (c: any) => {
        if (c.id === 2) throw AiGatewayError.upstream('渠道2挂了');
        return { data: { channel: c.id }, usage: usageOk };
      },
    });
    const out = await svc.handleChat(makeCtx(), {
      model: 'gpt-4',
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(out).toEqual({ channel: 1 });
    expect(svc.usageService.record).toHaveBeenCalledTimes(1);
    const rec = svc.usageService.record.mock.calls[0][0];
    expect(rec.ok !== false || rec.status === 1).toBe(true);
    expect(rec.status).toBe(1);
    expect(rec.channelId).toBe(1);
    expect(rec.isStream).toBe(0);
    // 中间失败渠道要上报熔断，成功渠道要报成功
    expect(svc.routerService.reportFail).toHaveBeenCalledWith(2);
    expect(svc.routerService.reportSuccess).toHaveBeenCalledWith(
      1,
      expect.any(Number)
    );
    // 并发槽释放
    expect(svc.rateLimitService.release).toHaveBeenCalledWith(100);
  });

  it('全部渠道失败：只记一次失败用量，并抛出 502', async () => {
    const c1 = ch(1);
    const { svc } = build({
      pickSeq: [[c1], [c1], [c1]],
      chat: async () => {
        throw AiGatewayError.upstream('全挂');
      },
    });
    await expect(
      svc.handleChat(makeCtx(), {
        model: 'gpt-4',
        messages: [{ role: 'user', content: 'hi' }],
      })
    ).rejects.toBeInstanceOf(AiGatewayError);
    expect(svc.usageService.record).toHaveBeenCalledTimes(1);
    const rec = svc.usageService.record.mock.calls[0][0];
    expect(rec.status).toBe(0);
    expect(rec.httpStatus).toBe(502);
    expect(rec.requestId).toBeTruthy();
  });

  it('流式首字节前失败换渠道，最终成功只记一次', async () => {
    const c2 = ch(2);
    const c1 = ch(1);
    let calls = 0;
    const { svc } = build({
      pickSeq: [[c2], [c1]],
      chatStream: async (_ctx: any, c: any) => {
        calls += 1;
        if (c.id === 2) throw AiGatewayError.upstream('流前挂了');
        return { usage: usageOk, firstTokenMs: 9 };
      },
    });
    const ctx = makeCtx();
    const out = await svc.handleChat(ctx, {
      model: 'gpt-4',
      stream: true,
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(out).toBeUndefined();
    expect(calls).toBe(2);
    expect(svc.usageService.record).toHaveBeenCalledTimes(1);
    const rec = svc.usageService.record.mock.calls[0][0];
    expect(rec.status).toBe(1);
    expect(rec.isStream).toBe(1);
    expect(rec.channelId).toBe(1);
    expect(rec.firstTokenMs).toBe(9);
  });

  it('流式首字节后失败：不换渠道、只记一次失败、直接结束', async () => {
    const c1 = ch(1);
    // pick 只应被调用一次（首字节后不再换渠道）
    const { svc, pick } = build({
      pickSeq: [[c1], [c1]],
      chatStream: async () => {
        const err: any = AiGatewayError.upstream('流中断');
        err.data = { afterFirstByte: true };
        throw err;
      },
    });
    const out = await svc.handleChat(makeCtx(), {
      model: 'gpt-4',
      stream: true,
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(out).toBeUndefined();
    expect(pick).toHaveBeenCalledTimes(1);
    expect(svc.usageService.record).toHaveBeenCalledTimes(1);
    const rec = svc.usageService.record.mock.calls[0][0];
    expect(rec.status).toBe(0);
    expect(rec.isStream).toBe(1);
  });

  it('每次请求生成唯一 requestId 并写响应头', async () => {
    const { svc } = build({ pickSeq: [[ch(1)]] });
    const ctx = makeCtx();
    const seen: string[] = [];
    ctx.set = (k: string, v: string) => {
      if (k === 'X-Request-Id') seen.push(v);
    };
    await svc.handleChat(ctx, {
      model: 'gpt-4',
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(seen[0]).toBeTruthy();
    const rec = svc.usageService.record.mock.calls[0][0];
    expect(rec.requestId).toBe(seen[0]);
  });
});

describe('AiGatewayService · 上游模型名映射', () => {
  it('渠道只有一个真实模型时直接透传', async () => {
    const c = ch(1, { models: '["gpt-4o-mini"]' });
    let receivedModel = '';
    const { svc } = build({
      pickSeq: [[c]],
      chat: async (_c: any, b: any) => {
        receivedModel = b.model;
        return { data: {}, usage: usageOk };
      },
    });
    await svc.handleChat(makeCtx(), {
      model: 'gpt-4',
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(receivedModel).toBe('gpt-4o-mini');
  });

  it('多渠道模型且无映射时明确报错，不再静默取首个', async () => {
    const c = ch(1, { models: '["gpt-4o-mini","gpt-4o"]' });
    const { svc } = build({
      pickSeq: [[c]],
      chat: async () => ({ data: {}, usage: usageOk }),
    });
    await expect(
      svc.handleChat(makeCtx(), {
        model: 'gpt-4',
        messages: [{ role: 'user', content: 'hi' }],
      })
    ).rejects.toMatchObject({ code: 'AI_UPSTREAM_ERROR' });
  });

  it('extraConfig.modelMap 显式映射优先', async () => {
    const c = ch(1, {
      models: '["gpt-4o-mini","gpt-4o"]',
      extraConfig: JSON.stringify({ modelMap: { 'gpt-4': 'gpt-4o' } }),
    });
    let receivedModel = '';
    const { svc } = build({
      pickSeq: [[c]],
      chat: async (_c: any, b: any) => {
        receivedModel = b.model;
        return { data: {}, usage: usageOk };
      },
    });
    await svc.handleChat(makeCtx(), {
      model: 'gpt-4',
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(receivedModel).toBe('gpt-4o');
  });
});

describe('AiGatewayService · GET /v1/models', () => {
  it('按 allowedModels 过滤且只回开放模型', async () => {
    const { svc } = build({
      pickSeq: [],
      models: [
        model('gpt-4', { id: 1 }),
        model('gpt-3.5', { id: 2 }),
        model('hidden', { id: 3, isPublic: 0 }),
      ],
      ak: {
        id: 100,
        teamId: 1,
        memberId: 2,
        allowedModels: '["gpt-4"]',
        status: 1,
      },
    });
    const out = await svc.handleModels(makeCtx());
    expect(out.object).toBe('list');
    expect(out.data).toHaveLength(1);
    expect(out.data[0].id).toBe('gpt-4');
  });

  it('allowedModels 为空则返回全部开放模型', async () => {
    const { svc } = build({
      pickSeq: [],
      models: [model('gpt-4', { id: 1 }), model('gpt-3.5', { id: 2 })],
      ak: { id: 100, teamId: 1, memberId: 2, allowedModels: null, status: 1 },
    });
    const out = await svc.handleModels(makeCtx());
    expect(out.data).toHaveLength(2);
  });
});

describe('AiGatewayService · 审计口径', () => {
  it('缺 model 参数 → 404 modelNotFound', async () => {
    const { svc } = build({ pickSeq: [] });
    await expect(
      svc.handleChat(makeCtx(), { messages: [] })
    ).rejects.toMatchObject({
      httpStatus: 404,
    });
    expect(svc.usageService.record).not.toHaveBeenCalled();
  });
});
