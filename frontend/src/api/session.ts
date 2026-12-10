import { apiRequest } from './client';

export type SessionMode = 'demo' | 'own';

export interface SessionModeResponse {
  mode: SessionMode;
  workspace_id: string;
  seeded: boolean;
  message: string;
}

export async function selectSessionMode(mode: SessionMode): Promise<SessionModeResponse> {
  return apiRequest<SessionModeResponse>('/session/mode', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export async function sendSessionHeartbeat(): Promise<void> {
  await apiRequest('/session/heartbeat', { method: 'POST' });
}

export async function notifySessionEnd(): Promise<void> {
  await apiRequest('/session/end', { method: 'POST' });
}
