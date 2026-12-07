/**
 * T6 上游适配服务单测：SSE 分帧 + 非流式透传 + 流式转发与计量 + 错误归一化
 * 上游 axios 全部 mock，不依赖真实网络。
 */
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
    request: jest.fn(),
  },
}));

import axios from 'axios';
import { Readable } from 'stream';
import {
  AiUpstreamService,
  joinUpstreamUrl,
  normalizeUsage,
  sanitizeBody,
} from '../upstream';
import {
  endSSE,
  initSSE,
  startSSEHeartbeat,
  writeSSE,
  writeSSEComment,
} from '../../utils/sse';
import { AiGatewayError } from '../../utils/openai-error';

const mockedAxios: any = axios;

/** 构造测试渠道（Key 用假解密） */
function makeChannel(): any {
  return {
    id: 1,
    baseUrl: 'https://api.test/v1/',
    apiKeyCipher: 'cipher',
    timeout: 1000,
    extraConfig: null,
  };
}

/** 构造捕获写入的假 Koa ctx */
function makeCtx() {
  const writes: string[] = [];
  let ended = false;
  const res: any = {
    writableEnded: false,
    destroyed: false,
    write(chunk: string) {
      writes.push(chunk);
      return true;
    },
    end() {
      ended = true;
      res.writableEnded = true;
    },
    flushHeaders() {
      /* noop */
    },
    setHeader() {
      /* noop */
    },
  };
  const ctx: any = {
    status: 0,
    respond: true,
    res,
    set() {
      /* noop */
    },
  };
  return {
    ctx,
    writes,
    isEnded: () => ended,
  };
}

/** 由若干 SSE 文本块构造可读流 */
function streamOf(chunks: string[]): Readable {
  return Readable.from(chunks.map(c => Buffer.from(c, 'utf8')));
}

/** 新实例并注入假 crypto */
function makeSvc(): AiUpstreamService {
  const svc = new AiUpstreamService();
  (svc as any).crypto = { decrypt: () => 'sk-plain-test' };
  return svc;
}

describe('上游适配·纯函数', () => {
  it('joinUpstreamUrl 去尾斜杠 + 补前导斜杠', () => {
    expect(joinUpstreamUrl('https://api.test/v1/', '/chat/completions')).toBe(
      'https://api.test/v1/chat/completions'
    );
    expect(joinUpstreamUrl('https://api.test/v1', 'models')).toBe(
      'https://api.test/v1/models'
    );
  });

  it('sanitizeBody 剥离 requestId 与下划线私有键', () => {
    const out = sanitizeBody({
      model: 'm',
      requestId: 'r1',
      _x: 1,
      messages: [],
    });
    expect(out).toEqual({ model: 'm', messages: [] });
  });

  it('normalizeUsage 上游有 usage 时原样采用、estimated=false', () => {
    const u = normalizeUsage(
      { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 },
      {},
      ''
    );
    expect(u.total_tokens).toBe(7);
    expect(u.estimated).toBe(false);
  });

  it('normalizeUsage 缺 usage 时本地估算、estimated=true', () => {
    const u = normalizeUsage(
      null,
      { messages: [{ role: 'user', content: 'hello world' }] },
      'abcd'
    );
    expect(u.estimated).toBe(true);
    expect(u.prompt_tokens).toBeGreaterThan(0);
    expect(u.total_tokens).toBe(u.prompt_tokens + u.completion_tokens);
  });
});

describe('SSE 工具', () => {
  it('initSSE / writeSSE / comment / endSSE 分帧正确', () => {
    const { ctx, writes, isEnded } = makeCtx();
    initSSE(ctx);
    expect(ctx.status).toBe(200);
    expect(ctx.respond).toBe(false);
    writeSSE(ctx, '{"a":1}');
    writeSSEComment(ctx, 'ping');
    endSSE(ctx);
    expect(writes[0]).toBe('data: {"a":1}\n\n');
    expect(writes[1]).toBe(': ping\n\n');
    expect(writes[2]).toBe('data: [DONE]\n\n');
    expect(isEnded()).toBe(true);
  });

  it('startSSEHeartbeat 返回清理函数', () => {
    const { ctx } = makeCtx();
    initSSE(ctx);
    const stop = startSSEHeartbeat(ctx, 5);
    expect(typeof stop).toBe('function');
    stop();
  });
});

describe('AiUpstreamService.chat 非流式', () => {
  beforeEach(() => jest.clearAllMocks());

  it('透传上游 JSON 并归一化 usage', async () => {
    mockedAxios.post.mockResolvedValue({
      data: {
        id: 'chatcmpl-1',
        object: 'chat.completion',
        choices: [
          { index: 0, message: { role: 'assistant', content: '你好' } },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 30, total_tokens: 42 },
      },
    });
    const svc = makeSvc();
    const out = await svc.chat(makeChannel(), {
      model: 'deepseek-chat',
      requestId: 'r-1',
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(out.data.choices[0].message.content).toBe('你好');
    expect(out.usage.total_tokens).toBe(42);
    expect(out.usage.estimated).toBe(false);
    // 向上游发送时不带 requestId，且 stream=false
    const sentBody = mockedAxios.post.mock.calls[0][1];
    expect(sentBody.requestId).toBeUndefined();
    expect(sentBody.stream).toBe(false);
    // 鉴权头为解密后的 Key
    const sentCfg = mockedAxios.post.mock.calls[0][2];
    expect(sentCfg.headers.Authorization).toBe('Bearer sk-plain-test');
  });

  it('上游超时 → 抛 AI_TIMEOUT', async () => {
    mockedAxios.post.mockRejectedValue({
      code: 'ECONNABORTED',
      message: 'timeout of 1000ms exceeded',
    });
    const svc = makeSvc();
    await expect(
      svc.chat(makeChannel(), { model: 'm', messages: [] })
    ).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
  });
});

describe('AiUpstreamService.chatStream 流式（AC-4）', () => {
  beforeEach(() => jest.clearAllMocks());

  it('按序转发帧、末尾补 [DONE]、取末块 usage 计量', async () => {
    const chunks = [
      'data: {"id":"1","choices":[{"delta":{"content":"你"}}]}\n\n',
      'data: {"id":"1","choices":[{"delta":{"content":"好"}}]}\n\n',
      'data: {"id":"1","choices":[],"usage":{"prompt_tokens":5,"completion_tokens":2,"total_tokens":7}}\n\n',
      'data: [DONE]\n\n',
    ];
    mockedAxios.request.mockResolvedValue({
      status: 200,
      data: streamOf(chunks),
    });
    const svc = makeSvc();
    const { ctx, writes, isEnded } = makeCtx();
    let recorded: any = null;
    const result = await svc.chatStream(
      ctx,
      makeChannel(),
      { model: 'm', messages: [{ role: 'user', content: 'hi' }] },
      u => {
        recorded = u;
      }
    );
    expect(result.usage.total_tokens).toBe(7);
    expect(result.usage.estimated).toBe(false);
    expect(recorded.total_tokens).toBe(7);
    // 数据帧原样转发
    expect(writes).toContain(
      'data: {"id":"1","choices":[{"delta":{"content":"你"}}]}\n\n'
    );
    // 只补一次 [DONE] 且位于末尾
    expect(writes[writes.length - 1]).toBe('data: [DONE]\n\n');
    expect(writes.filter(w => w.includes('[DONE]')).length).toBe(1);
    expect(isEnded()).toBe(true);
    // 请求带上 include_usage
    expect(
      mockedAxios.request.mock.calls[0][0].data.stream_options.include_usage
    ).toBe(true);
  });

  it('首字节前失败 → 抛 AI_TIMEOUT 且不向客户端写任何内容', async () => {
    mockedAxios.request.mockRejectedValue({
      code: 'ETIMEDOUT',
      message: 'timeout',
    });
    const svc = makeSvc();
    const { ctx, writes } = makeCtx();
    await expect(
      svc.chatStream(
        ctx,
        makeChannel(),
        { model: 'm', messages: [] },
        () => undefined
      )
    ).rejects.toBeInstanceOf(AiGatewayError);
    expect(writes.length).toBe(0);
  });

  it('首字节后流中断 → 写 error 帧 + [DONE] 并 reject(afterFirstByte)', async () => {
    const badStream = new Readable({
      read() {
        /* noop */
      },
    });
    mockedAxios.request.mockResolvedValue({ status: 200, data: badStream });
    const svc = makeSvc();
    const { ctx, writes, isEnded } = makeCtx();
    const p = svc.chatStream(
      ctx,
      makeChannel(),
      { model: 'm', messages: [{ role: 'user', content: 'hi' }] },
      () => undefined
    );
    // 下一个 tick 触发流错误
    setImmediate(() => badStream.emit('error', new Error('socket hang up')));
    await expect(p).rejects.toMatchObject({ code: 'AI_UPSTREAM_ERROR' });
    expect(writes.some(w => w.includes('AI_UPSTREAM_ERROR'))).toBe(true);
    expect(writes[writes.length - 1]).toBe('data: [DONE]\n\n');
    expect(isEnded()).toBe(true);
  });
});
