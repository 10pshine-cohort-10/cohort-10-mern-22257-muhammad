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

// localStorage is shared by every tab, so this tab also remembers which token it started with.
// Without that, logging in as someone else in another tab would save this tab's notes to them.
let tabToken: string | null = null;

export const tokenStorage = {
  load(): string | null {
    tabToken = localStorage.getItem(TOKEN_KEY);
    return tabToken;
  },
  get(): string | null {
    return tabToken;
  },
  set(token: string): void {
    tabToken = token;
    localStorage.setItem(TOKEN_KEY, token);
  },
  clear(): void {
    if (!tokenStorage.changedInAnotherTab()) {
      localStorage.removeItem(TOKEN_KEY);
    }
    tabToken = null;
  },
  changedInAnotherTab(): boolean {
    return tabToken !== null && localStorage.getItem(TOKEN_KEY) !== tabToken;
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
  // Login and signup start a new session, so an old token must not block them or be sent along
  withoutToken?: boolean;
}

function isErrorResponse(data: unknown): data is ErrorResponse {
  if (typeof data !== 'object' || data === null || !('error' in data)) {
    return false;
  }
  const { error } = data;
  return typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string';
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!options.withoutToken && tokenStorage.changedInAnotherTab()) {
    throw new ApiError('You logged in or out in another tab. Copy anything unsaved, then reload this page', 0);
  }
  const token = options.withoutToken ? null : tokenStorage.get();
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
