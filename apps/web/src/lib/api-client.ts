import {
  ERROR_CODES,
  type ErrorCode,
  type Locale,
} from '@careerpilot/shared';

export interface ApiEnvelope<T> {
  readonly data: T;
  readonly meta?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  readonly error: {
    readonly code: ErrorCode;
    readonly message: string;
    readonly details?: ReadonlyArray<{ readonly field?: string; readonly message: string }>;
  };
  readonly requestId?: string;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly requestId?: string;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly getLocale: () => Locale;
  readonly getAccessToken?: () => string | null;
  readonly fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly getLocale: () => Locale;
  private readonly getAccessToken?: () => string | null;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.getLocale = options.getLocale;
    this.getAccessToken = options.getAccessToken;
    this.fetchImpl =
      options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const headers: Record<string, string> = {
      'Accept-Language': this.getLocale(),
      ...options.headers,
    };

    const token = this.getAccessToken?.();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let body: string | undefined;
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    const response = await this.fetchImpl(`${this.baseUrl}${normalizedPath}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body,
    });

    if (!response.ok) {
      const errorPayload = (await response
        .json()
        .catch(() => null)) as ApiErrorEnvelope | null;
      throw new ApiClientError(
        response.status,
        errorPayload?.error?.code ?? ERROR_CODES.INTERNAL_SERVER_ERROR,
        errorPayload?.error?.message ?? `HTTP ${response.status}`,
        errorPayload?.requestId,
      );
    }

    const payload = (await response.json()) as ApiEnvelope<T>;
    return payload.data;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'POST', body });
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body });
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PATCH', body });
  }

  delete<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'DELETE', body });
  }
}
