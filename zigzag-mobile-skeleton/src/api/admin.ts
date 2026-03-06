import { getAdminApiKey } from './config';
import { apiRequest } from './client';

export type PendingSubmission = {
  submissionId: string;
  sessionId: string;
  userId: string;
  challengeId: string;
  mediaUrl: string;
  verification: string;
  riskScore: number;
  decision: string;
  submittedAt: string;
};

type AdminHeaders = Record<string, string>;

function buildAdminHeaders(customKey?: string, actor?: string): AdminHeaders {
  const key = (customKey ?? getAdminApiKey()).trim();
  const headers: AdminHeaders = {};
  if (key.length > 0) {
    headers['x-admin-key'] = key;
  }
  if (actor && actor.trim().length > 0) {
    headers['x-admin-actor'] = actor.trim();
  }
  return headers;
}

export const adminApi = {
  listPendingSubmissions: (limit = 50, customKey?: string, actor?: string) =>
    apiRequest<{ items: PendingSubmission[] }>(`/admin/submissions/pending?limit=${limit}`, {
      headers: buildAdminHeaders(customKey, actor)
    }),
  moderateSubmission: (
    submissionId: string,
    payload: { verification: 'verified' | 'rejected' | 'flagged'; pointsAwarded?: number; note?: string },
    customKey?: string,
    actor?: string
  ) =>
    apiRequest<{ submissionId: string; verification: string; pointsAwarded: number }>(
      `/admin/submissions/${submissionId}/decision`,
      {
        method: 'POST',
        headers: buildAdminHeaders(customKey, actor),
        body: payload
      }
    ),
  requeueAiSubmission: (submissionId: string, customKey?: string, actor?: string) =>
    apiRequest<{ submissionId: string; status: string }>(`/admin/ai/requeue/${submissionId}`, {
      method: 'POST',
      headers: buildAdminHeaders(customKey, actor)
    }),
  listAuditLogs: (limit = 20, customKey?: string, actor?: string) =>
    apiRequest<{
      items: Array<{
        id: number;
        actor: string;
        action: string;
        targetType: string;
        targetId: string | null;
        createdAt: string;
      }>;
    }>(`/admin/audit-logs?limit=${limit}`, {
      headers: buildAdminHeaders(customKey, actor)
    })
};
