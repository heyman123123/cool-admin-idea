/**
 * 统一网关错误（OpenAI 兼容错误体）
 *
 * 错误码集中此处一处，防止控制器 / service 各自拼错误 JSON 而漂移。
 * 对外响应体固定为：{"error":{"message":"...","type":"ai_error","code":"AI_XXX"}}
 */

/** 网关错误码枚举（HTTP 状态与 AC-6 对齐） */
export type AiErrorCode =
  | 'AI_INVALID_KEY' // 401：无效/禁用/过期 Key
  | 'AI_NO_PERMISSION' // 403：无模型权限 / IP 不允许 / 超 token 配额
  | 'AI_RATE_LIMITED' // 429：RPM/RPD/并发超限
  | 'AI_MODEL_NOT_FOUND' // 404：模型不存在或未开放
  | 'AI_UPSTREAM_ERROR' // 502：上游错误且无可用渠道
  | 'AI_TIMEOUT'; // 504：上游超时

/** OpenAI 错误响应体 */
export interface OpenAIErrorBody {
  error: {
    message: string;
    type: string;
    code: string;
  };
}

/** 错误码 → 默认 HTTP 状态 */
const CODE_STATUS: Record<string, number> = {
  AI_INVALID_KEY: 401,
  AI_NO_PERMISSION: 403,
  AI_RATE_LIMITED: 429,
  AI_MODEL_NOT_FOUND: 404,
  AI_UPSTREAM_ERROR: 502,
  AI_TIMEOUT: 504,
};

/**
 * 网关统一业务异常
 */
export class AiGatewayError extends Error {
  /** 业务错误码（AI_XXX） */
  code: string;
  /** HTTP 状态码 */
  httpStatus: number;
  /** 附加数据（如重试秒数） */
  data?: any;

  constructor(code: string, message: string, httpStatus?: number, data?: any) {
    super(message);
    this.name = 'AiGatewayError';
    this.code = code;
    this.httpStatus = httpStatus || CODE_STATUS[code] || 500;
    this.data = data;
    // 兼容降级编译后 instanceof 判断
    Object.setPrototypeOf(this, AiGatewayError.prototype);
  }

  /** 401：无效/禁用/过期 Key */
  static invalidKey(message = '无效或已禁用的 API Key'): AiGatewayError {
    return new AiGatewayError('AI_INVALID_KEY', message, 401);
  }

  /** 403：无模型权限 / IP 不允许 / 超 token 配额 */
  static noPermission(message = '无权访问该资源'): AiGatewayError {
    return new AiGatewayError('AI_NO_PERMISSION', message, 403);
  }

  /** 429：RPM/RPD/并发超限 */
  static rateLimited(message = '请求过于频繁，请稍后重试'): AiGatewayError {
    return new AiGatewayError('AI_RATE_LIMITED', message, 429);
  }

  /** 404：模型不存在或未开放 */
  static modelNotFound(message = '模型不存在或未开放'): AiGatewayError {
    return new AiGatewayError('AI_MODEL_NOT_FOUND', message, 404);
  }

  /** 502：上游错误且无可用渠道 */
  static upstream(message = '上游服务异常'): AiGatewayError {
    return new AiGatewayError('AI_UPSTREAM_ERROR', message, 502);
  }

  /** 504：上游超时 */
  static timeout(message = '上游服务超时'): AiGatewayError {
    return new AiGatewayError('AI_TIMEOUT', message, 504);
  }
}

/**
 * 构造 OpenAI 兼容错误体
 */
export function buildOpenAIErrorBody(
  message: string,
  code: string
): OpenAIErrorBody {
  return {
    error: {
      message,
      type: 'ai_error',
      code,
    },
  };
}

/**
 * 任意错误 → OpenAI 兼容响应 {status, body}
 * - AiGatewayError：按其状态码 / 错误码；上游 4xx 原样透出
 * - 上游超时类（ECONNABORTED/ETIMEDOUT）：504 AI_TIMEOUT
 * - 其它：502 AI_UPSTREAM_ERROR
 */
export function toOpenAIError(err: unknown): {
  status: number;
  body: OpenAIErrorBody;
} {
  if (err instanceof AiGatewayError) {
    // 上游 4xx 原样透出：客户传参错误不该被包装成 502，
    // 同时让网关的 isRetryable() 判定为非可重试，避免换渠道重复烧钱。
    let status = err.httpStatus;
    const upstreamStatus = Number((err as any).data?.upstreamStatus);
    if (
      status === 502 &&
      Number.isFinite(upstreamStatus) &&
      upstreamStatus >= 400 &&
      upstreamStatus < 500
    ) {
      status = upstreamStatus;
    }
    return {
      status,
      body: buildOpenAIErrorBody(err.message, err.code),
    };
  }
  const anyErr: any = err;
  const errCode = anyErr && anyErr.code;
  if (
    errCode === 'ECONNABORTED' ||
    errCode === 'ETIMEDOUT' ||
    anyErr?.isAxiosTimeout === true
  ) {
    return {
      status: 504,
      body: buildOpenAIErrorBody(
        anyErr?.message || '上游请求超时',
        'AI_TIMEOUT'
      ),
    };
  }
  const message = (anyErr && (anyErr.message || anyErr.msg)) || '网关内部错误';
  return {
    status: 502,
    body: buildOpenAIErrorBody(String(message), 'AI_UPSTREAM_ERROR'),
  };
}
