import { apiRequest } from './client';

export type ActiveChallenge = {
  id: string;
  title: string;
  description: string;
  hint: string | null;
  challengeType: string;
  difficulty: string;
  zoneId: string;
  acceptRadiusM: number;
  timeLimitSecs: number;
  pointReward: number;
  bonusPerMinEarly: number;
  maxWinners: number;
  startsAt: string;
  expiresAt: string;
};

export const challengesApi = {
  listActive: (limit = 20) => apiRequest<{ items: ActiveChallenge[] }>(`/challenges/active?limit=${limit}`)
};
