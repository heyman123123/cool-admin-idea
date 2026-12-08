/**
 * 后端访问层：只有 Nitro 服务端调用，浏览器永远拿不到后端地址。
 * 后端统一结构 { code, message, data }，成功 code=1000。
 */
export interface BackendResult<T = any> {
  ok: boolean;
  status: number;
  code: number;
  message: string;
  data: T | null;
}

interface BackendOptions {
  method?: string;
  query?: Record<string, any>;
  body?: any;
  headers?: Record<string, string>;
  timeout?: number;
}

export async function backendRequest<T = any>(
  event: any,
  path: string,
  options: BackendOptions = {}
): Promise<BackendResult<T>> {
  const config = useRuntimeConfig(event);
  const base = String(config.apiBase || '').replace(/\/+$/, '');
  const url = `${base}${path}`;
  try {
    const response = await $fetch.raw<any>(url, {
      method: (options.method || 'GET') as any,
      query: options.query,
      body: options.body,
      headers: options.headers,
      timeout: options.timeout ?? 6000,
      ignoreResponseError: true,
    });
    const body: any = response._data;
    const code =
      body && typeof body === 'object' && typeof body.code === 'number'
        ? body.code
        : 1000;
    return {
      ok: response.status < 400 && code === 1000,
      status: response.status,
      code,
      message: (body && body.message) || '',
      data: (body && body.data !== undefined ? body.data : body) as T,
    };
  } catch (error: any) {
    return {
      ok: false,
      status: error?.statusCode || 502,
      code: 1001,
      message: '后端服务暂不可用',
      data: null,
    };
  }
}
