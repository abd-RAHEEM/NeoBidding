import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setActiveWorkspaceId } from '../api/client';
import {
  notifySessionEnd,
  selectSessionMode,
  sendSessionHeartbeat,
  type SessionMode,
} from '../api/session';

export type GuardPhase = 'disabled' | 'selecting' | 'active' | 'grace' | 'expired';

export const SESSION_DURATION_SEC = 5 * 60; // 5 minutes
export const GRACE_DURATION_SEC = 1 * 60;   // 1 minute
const TOTAL_DURATION_SEC = SESSION_DURATION_SEC + GRACE_DURATION_SEC;
const STORAGE_KEY = 'neobidding_guard_session_v1';

interface StoredGuardSession {
  mode: SessionMode;
  workspaceId: string;
  startedAtMs: number;
  warningDismissed: boolean;
}

interface SessionGuardContextValue {
  isGuardEnabled: boolean;
  phase: GuardPhase;
  mode: SessionMode | null;
  remainingSeconds: number;
  isBlurred: boolean;
  isPollingAllowed: boolean;
  showWarningModal: boolean;
  isSubmittingMode: boolean;
  submittingModeTarget: SessionMode | null;
  modeError: string | null;
  chooseMode: (mode: SessionMode) => Promise<void>;
  dismissWarningModal: () => void;
}

const SessionGuardContext = createContext<SessionGuardContextValue | undefined>(undefined);

function checkGuardEnabled(): boolean {
  if (import.meta.env.VITE_DEMO_GUARD === 'true') {
    return true;
  }
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo_guard') === 'true' || params.get('demo_guard') === '1') {
      return true;
    }
  }
  return false;
}

function readStoredSession(): StoredGuardSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGuardSession;
    if (
      parsed &&
      (parsed.mode === 'demo' || parsed.mode === 'own') &&
      typeof parsed.workspaceId === 'string' &&
      typeof parsed.startedAtMs === 'number'
    ) {
      return parsed;
    }
  } catch {
    // Ignore corrupt storage
  }
  return null;
}

function writeStoredSession(session: StoredGuardSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function computePhaseState(session: StoredGuardSession | null): {
  phase: GuardPhase;
  remainingSeconds: number;
  showWarningModal: boolean;
} {
  if (!session) {
    return { phase: 'selecting', remainingSeconds: SESSION_DURATION_SEC, showWarningModal: false };
  }
  const elapsedSec = Math.max(0, Math.floor((Date.now() - session.startedAtMs) / 1000));
  if (elapsedSec < SESSION_DURATION_SEC) {
    return {
      phase: 'active',
      remainingSeconds: SESSION_DURATION_SEC - elapsedSec,
      showWarningModal: false,
    };
  }
  if (elapsedSec < TOTAL_DURATION_SEC) {
    return {
      phase: 'grace',
      remainingSeconds: TOTAL_DURATION_SEC - elapsedSec,
      showWarningModal: !session.warningDismissed,
    };
  }
  return { phase: 'expired', remainingSeconds: 0, showWarningModal: false };
}

export const SessionGuardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const isGuardEnabled = useMemo(() => checkGuardEnabled(), []);

  const [storedSession, setStoredSession] = useState<StoredGuardSession | null>(() => {
    if (!isGuardEnabled) return null;
    const s = readStoredSession();
    if (s) {
      // If a previous session already expired before this tab/browser was opened,
      // clear it so the user starts fresh from the initial mode-selection modal.
      if (computePhaseState(s).phase === 'expired') {
        clearStoredSession();
        setActiveWorkspaceId(null);
        return null;
      }
      setActiveWorkspaceId(s.workspaceId);
    }
    return s;
  });

  const initialComputed = useMemo(
    () => (isGuardEnabled ? computePhaseState(storedSession) : { phase: 'disabled' as GuardPhase, remainingSeconds: 0, showWarningModal: false }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isGuardEnabled]
  );

  const [phase, setPhase] = useState<GuardPhase>(initialComputed.phase);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(initialComputed.remainingSeconds);
  const [showWarningModal, setShowWarningModal] = useState<boolean>(initialComputed.showWarningModal);
  const [isSubmittingMode, setIsSubmittingMode] = useState<boolean>(false);
  const [submittingModeTarget, setSubmittingModeTarget] = useState<SessionMode | null>(null);
  const [modeError, setModeError] = useState<string | null>(null);

  const endNotifiedRef = useRef(false);

  const syncFromSession = useCallback((session: StoredGuardSession | null) => {
    if (!isGuardEnabled) return;
    setActiveWorkspaceId(session ? session.workspaceId : null);
    const next = computePhaseState(session);
    setPhase(next.phase);
    setRemainingSeconds(next.remainingSeconds);
    setShowWarningModal(next.showWarningModal);
    if (next.phase === 'expired' && !endNotifiedRef.current) {
      endNotifiedRef.current = true;
      notifySessionEnd().catch(() => {});
    }
  }, [isGuardEnabled]);

  const chooseMode = useCallback(
    async (chosenMode: SessionMode) => {
      setIsSubmittingMode(true);
      setSubmittingModeTarget(chosenMode);
      setModeError(null);
      try {
        const res = await selectSessionMode(chosenMode);
        const newSession: StoredGuardSession = {
          mode: chosenMode,
          workspaceId: res.workspace_id,
          startedAtMs: Date.now(),
          warningDismissed: false,
        };
        setActiveWorkspaceId(newSession.workspaceId);
        writeStoredSession(newSession);
        setStoredSession(newSession);
        endNotifiedRef.current = false;
        syncFromSession(newSession);
        await queryClient.invalidateQueries({ queryKey: ['rfqs'] });
        await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      } catch (err: any) {
        setModeError(
          err?.message || 'Unable to initialize workspace. Please verify the backend service is awake.'
        );
      } finally {
        setIsSubmittingMode(false);
        setSubmittingModeTarget(null);
      }
    },
    [queryClient, syncFromSession]
  );

  const dismissWarningModal = useCallback(() => {
    if (!storedSession) return;
    const updated: StoredGuardSession = { ...storedSession, warningDismissed: true };
    writeStoredSession(updated);
    setStoredSession(updated);
    setShowWarningModal(false);
  }, [storedSession]);

  // Wall-clock 1-second ticker (resilient to tab throttling & reloads)
  useEffect(() => {
    if (!isGuardEnabled || !storedSession) return;
    syncFromSession(storedSession);

    const interval = setInterval(() => {
      syncFromSession(storedSession);
    }, 1000);

    return () => clearInterval(interval);
  }, [isGuardEnabled, storedSession, syncFromSession]);

  // Multi-tab synchronization via localStorage 'storage' event
  useEffect(() => {
    if (!isGuardEnabled) return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const updated = readStoredSession();
      if (!updated && endNotifiedRef.current) {
        return;
      }
      setStoredSession(updated);
      syncFromSession(updated);
      queryClient.invalidateQueries({ queryKey: ['rfqs'] });
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [isGuardEnabled, queryClient, syncFromSession]);

  // Periodic heartbeat while active or in grace window (every 60s)
  useEffect(() => {
    if (!isGuardEnabled || (phase !== 'active' && phase !== 'grace')) {
      return;
    }

    const heartbeatInterval = setInterval(() => {
      sendSessionHeartbeat().catch(() => {});
    }, 60000);

    return () => clearInterval(heartbeatInterval);
  }, [isGuardEnabled, phase]);

  const isBlurred = isGuardEnabled && (phase === 'selecting' || phase === 'expired');
  const isPollingAllowed = !isGuardEnabled || phase === 'active' || phase === 'grace';

  const value: SessionGuardContextValue = {
    isGuardEnabled,
    phase,
    mode: storedSession?.mode ?? null,
    remainingSeconds,
    isBlurred,
    isPollingAllowed,
    showWarningModal,
    isSubmittingMode,
    submittingModeTarget,
    modeError,
    chooseMode,
    dismissWarningModal,
  };

  return <SessionGuardContext.Provider value={value}>{children}</SessionGuardContext.Provider>;
};

export function useSessionGuard(): SessionGuardContextValue {
  const ctx = useContext(SessionGuardContext);
  if (!ctx) {
    throw new Error('useSessionGuard must be used within SessionGuardProvider');
  }
  return ctx;
}
