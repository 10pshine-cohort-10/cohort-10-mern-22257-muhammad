import { ErrorResponse } from '../types';

const API_BASE = '/api';
const TOKEN_KEY = 'token';
const GENERIC_ERROR = 'Something went wrong, please try again';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const tokenStorage = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  set(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  },
  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
  },
};

// AuthContext sets this so an expired token on any request logs the user out
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
}

function isErrorResponse(data: unknown): data is ErrorResponse {
  if (typeof data !== 'object' || data === null || !('error' in data)) {
    return false;
  }
  const { error } = data;
  return typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string';
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = tokenStorage.get();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (err) {
    throw new ApiError('Could not reach the server, please check your connection', 0, { cause: err });
  }

  let data: unknown = null;
  if (response.headers.get('content-type')?.includes('application/json')) {
    try {
      data = await response.json();
    } catch (err) {
      throw new ApiError(GENERIC_ERROR, response.status, { cause: err });
    }
  }

  if (!response.ok) {
    // A 401 on a request that sent a token means the token is no longer valid.
    // Without a token (a wrong password on login) it is a normal form error.
    if (response.status === 401 && token && onUnauthorized) {
      onUnauthorized();
    }
    throw new ApiError(isErrorResponse(data) ? data.error.message : GENERIC_ERROR, response.status);
  }

  return data as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : GENERIC_ERROR;
}
