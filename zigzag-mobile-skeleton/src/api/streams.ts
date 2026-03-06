import { apiRequest } from './client';

export type StreamResponse = {
  streamId: string;
  channelId: string;
  title: string;
  isLive: boolean;
  huntSessionId: string | null;
};

export type StreamStatusResponse = {
  streamId: string;
  userId: string;
  title: string;
  isLive: boolean;
  huntSessionId: string | null;
  huntSessionStatus: string | null;
  huntSessionExpiresAt: string | null;
  clutchWindow: boolean;
};

type AckResponse = {
  status: string;
};

export const streamsApi = {
  start: (payload: { title: string; huntSessionId?: string }) =>
    apiRequest<StreamResponse>('/streams/start', { method: 'POST', body: payload }),
  status: (streamId: string) => apiRequest<StreamStatusResponse>(`/streams/${streamId}/status`),
  end: (streamId: string) => apiRequest<AckResponse>(`/streams/${streamId}/end`, { method: 'POST' }),
  falseHint: (streamId: string, hint: string) =>
    apiRequest<{ streamId: string; paidCoins: number }>(`/streams/${streamId}/false-hint`, {
      method: 'POST',
      body: { hint }
    }),
  bountyPredict: (streamId: string, prediction: 'success' | 'fail', etaSeconds?: number) =>
    apiRequest<AckResponse>(`/streams/${streamId}/bounty/predict`, {
      method: 'POST',
      body: { prediction, etaSeconds: etaSeconds ?? null }
    }),
  spectatorGuess: (streamId: string, guessText: string) =>
    apiRequest<AckResponse>(`/streams/${streamId}/spectator-guess`, {
      method: 'POST',
      body: { guessText }
    })
};
