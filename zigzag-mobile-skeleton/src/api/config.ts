const FALLBACK_API_BASE_URL = 'http://localhost:3000';

export function getApiBaseUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : FALLBACK_API_BASE_URL;
}

export function getSocketBaseUrl() {
  const apiBase = getApiBaseUrl();
  return apiBase.endsWith('/api') ? apiBase.slice(0, -4) : apiBase;
}

export function getRealtimeWsBaseUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_REALTIME_WS_URL?.trim();
  if (fromEnv && fromEnv.length > 0) {
    return fromEnv;
  }

  const socketBase = getSocketBaseUrl();
  if (socketBase.startsWith('https://')) {
    return socketBase.replace('https://', 'wss://');
  }
  if (socketBase.startsWith('http://')) {
    return socketBase.replace('http://', 'ws://');
  }
  return socketBase;
}

export function isAdminToolsEnabled() {
  return process.env.EXPO_PUBLIC_ENABLE_ADMIN_TOOLS === 'true';
}

export function getAdminApiKey() {
  return process.env.EXPO_PUBLIC_ADMIN_API_KEY?.trim() ?? '';
}

export function isRealtimeEnabled() {
  return process.env.EXPO_PUBLIC_ENABLE_REALTIME === 'true';
}
