import { getApiBaseUrl } from './config';
import { getSessionTokens, tryRefreshAccessToken } from './session';
import { Platform } from 'react-native';

const REQUEST_TIMEOUT_MS = 12000;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}, isRetry = false): Promise<T> {
  const { method = 'GET', token, body, headers, skipAuthRefresh = false } = options;
  const activeToken = token ?? getSessionTokens()?.token;
  const primaryBaseUrl = getApiBaseUrl();
  const candidateBaseUrls = [primaryBaseUrl];
  if (Platform.OS === 'android') {
    candidateBaseUrls.push(primaryBaseUrl.replace('://localhost', '://10.0.2.2'));
    candidateBaseUrls.push(primaryBaseUrl.replace('://127.0.0.1', '://10.0.2.2'));
    candidateBaseUrls.push(primaryBaseUrl.replace('://192.168.0.109', '://10.0.2.2'));
  }
  const uniqueBaseUrls = [...new Set(candidateBaseUrls)];

  let res: Response | null = null;
  let lastTransportError: Error | null = null;

  for (const baseUrl of uniqueBaseUrls) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
          ...(headers ?? {})
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal
      });
      lastTransportError = null;
      break;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        lastTransportError = new Error(`Request timed out for ${baseUrl}`);
      } else {
        lastTransportError =
          error instanceof Error ? error : new Error('Network error. Could not reach server.');
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  if (!res) {
    throw new ApiError(lastTransportError?.message ?? 'Network error. Could not reach server.', 0);
  }

  if (res.status === 401 && !skipAuthRefresh && !isRetry) {
    const refreshedToken = await tryRefreshAccessToken();
    if (refreshedToken) {
      return apiRequest<T>(path, { ...options, token: refreshedToken }, true);
    }
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message?: unknown }).message ?? `Request failed (${res.status})`)
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return data as T;
}
