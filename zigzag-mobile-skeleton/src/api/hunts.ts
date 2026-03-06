import { apiRequest } from './client';

export type HuntSessionStatus = {
  id: string;
  challengeId: string;
  startedAt: string;
  expiresAt: string;
  status: string;
  submissionId: string | null;
};

export type SubmitSessionResponse = {
  sessionId: string;
  submissionId: string;
  accepted: boolean;
  verification: string;
  status: string;
  pointsAwarded: number;
  distanceM: number;
  estimatedSpeedKmh: number | null;
  antiCheatRiskScore: number;
  trustScore: number;
  aiQueued: boolean;
  flags: string[];
};

export type SubmissionStatus = {
  id: string;
  sessionId: string;
  challengeId: string;
  verification: string;
  pointsAwarded: number;
  aiConfidence: number | null;
  submittedAt: string;
};

export const huntsApi = {
  startSession: (challengeId: string) =>
    apiRequest<HuntSessionStatus>('/hunts/sessions/start', {
      method: 'POST',
      body: { challengeId }
    }),
  submitSession: (
    sessionId: string,
    payload: {
      mediaUrl: string;
      submittedLat: number;
      submittedLng: number;
      accuracyM: number;
      motionConfidence?: number;
      previousPing?: {
        lat: number;
        lng: number;
        recordedAt: string;
        accuracyM: number;
        motionConfidence?: number;
      };
      antiCheat?: {
        mockLocationDetected?: boolean;
        cellTowerDistanceM?: number;
        exifCapturedAt?: string;
        screenshotDetected?: boolean;
        aiGeneratedSuspected?: boolean;
        clientIntegrityCompromised?: boolean;
        mediaReuseCount?: number;
        batteryLevelPct?: number;
        networkType?: string;
        appIntegrityVerdict?: string;
        deviceUptimeSecs?: number;
      };
    }
  ) =>
    apiRequest<SubmitSessionResponse>(`/hunts/sessions/${sessionId}/submit`, {
      method: 'POST',
      body: payload
    }),
  getSessionStatus: (sessionId: string) => apiRequest<HuntSessionStatus>(`/hunts/sessions/${sessionId}`),
  getSubmissionStatus: (submissionId: string) => apiRequest<SubmissionStatus>(`/hunts/submissions/${submissionId}`)
};
