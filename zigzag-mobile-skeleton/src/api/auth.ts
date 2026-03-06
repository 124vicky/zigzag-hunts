import { apiRequest } from './client';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

export type AuthSession = {
  token: string;
  refreshToken: string;
  user: AuthUser;
};

type Credentials = {
  email: string;
  password: string;
};

type SignUpPayload = Credentials & {
  displayName: string;
};

type AuthResponse = {
  token: string;
  refreshToken: string;
  user: AuthUser;
};

export const authApi = {
  signIn: (payload: Credentials) => apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: payload }),
  signUp: (payload: SignUpPayload) => apiRequest<AuthResponse>('/auth/signup', { method: 'POST', body: payload }),
  refresh: (refreshToken: string) =>
    apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      token: refreshToken,
      skipAuthRefresh: true
    }),
  logout: (token: string) =>
    apiRequest<{ success: boolean }>('/auth/logout', {
      method: 'POST',
      token,
      skipAuthRefresh: true
    }),
  me: (token: string) => apiRequest<AuthUser>('/auth/me', { token, skipAuthRefresh: true })
};
