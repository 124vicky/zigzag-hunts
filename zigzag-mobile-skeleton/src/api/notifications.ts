import { apiRequest } from './client';

export type NotificationItem = {
  id: string;
  type: 'follow' | 'message';
  title: string;
  subtitle: string;
  createdAt: string;
};

export const notificationsApi = {
  list: () => apiRequest<{ items: NotificationItem[] }>('/notifications')
};
