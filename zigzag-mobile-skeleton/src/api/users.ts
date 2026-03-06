import { apiRequest } from './client';

export type UserListItem = {
  id: string;
  name: string;
  handle: string;
};

export type DiscoverUserItem = UserListItem & {
  isFollowing: boolean;
  followerCount: number;
  score: number;
  rankSource: string;
};

export type MeResponse = {
  id: string;
  email: string;
  name: string;
  username: string | null;
  phone: string | null;
  bio: string | null;
  handle: string;
  stats: {
    followers: number;
    following: number;
    likes: number;
  };
};

export type UpdateMePayload = {
  displayName?: string;
  email?: string;
  username?: string;
  phone?: string;
  bio?: string;
};

export const usersApi = {
  me: () => apiRequest<MeResponse>('/users/me'),
  updateMe: (payload: UpdateMePayload) => apiRequest<MeResponse>('/users/me', { method: 'PATCH', body: payload }),
  myFollowers: () => apiRequest<{ items: UserListItem[] }>('/users/me/followers'),
  myFollowing: () => apiRequest<{ items: UserListItem[] }>('/users/me/following'),
  discover: (limit = 50) => apiRequest<{ items: DiscoverUserItem[] }>(`/users/discover?limit=${limit}`),
  search: (query: string, limit = 30) =>
    apiRequest<{ items: DiscoverUserItem[] }>(`/users/search?q=${encodeURIComponent(query)}&limit=${limit}`),
  follow: (userId: string) => apiRequest<{ success: boolean }>(`/users/${userId}/follow`, { method: 'POST' }),
  unfollow: (userId: string) => apiRequest<{ success: boolean }>(`/users/${userId}/follow`, { method: 'DELETE' })
};
