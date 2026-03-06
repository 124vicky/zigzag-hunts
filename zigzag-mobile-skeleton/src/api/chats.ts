import { apiRequest } from './client';
import { UserListItem } from './users';

export type ChatThread = {
  id: string;
  user: UserListItem;
  preview: string;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  sender: UserListItem;
};

export const chatsApi = {
  threads: () => apiRequest<{ items: ChatThread[] }>('/chats/threads'),
  createOrOpenThread: (userId: string) =>
    apiRequest<ChatThread>('/chats/threads', {
      method: 'POST',
      body: { userId }
    }),
  messages: (threadId: string) => apiRequest<{ items: ChatMessage[] }>(`/chats/threads/${threadId}/messages`),
  sendMessage: (threadId: string, body: string) =>
    apiRequest<ChatMessage>(`/chats/threads/${threadId}/messages`, {
      method: 'POST',
      body: { body }
    })
};
