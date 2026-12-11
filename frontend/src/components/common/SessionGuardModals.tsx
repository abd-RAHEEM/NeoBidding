import React from 'react';
import { Clock, Database, ExternalLink, Layers, Loader2, ShieldAlert, Sparkles, Terminal } from 'lucide-react';
import { useSessionGuard } from '../../context/SessionGuardContext';

const REPO_URL = 'https://github.com/abd-RAHEEM/NeoBidding';

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SessionGuardModals: React.FC = () => {
  const {
    isGuardEnabled,
    phase,
    remainingSeconds,
    showWarningModal,
    isSubmittingMode,
    submittingModeTarget,
    modeError,
    chooseMode,
    dismissWarningModal,
  } = useSessionGuard();

  if (!isGuardEnabled) {
    return null;
  }

  // 1. Initial Welcome / Mode Selection Modal
  if (phase === 'selecting') {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink/35 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
      >
        <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-surface border border-hairline rounded-lg shadow-2xl">
          {/* Top Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-accent-orange via-accent-amber to-accent-green sticky top-0 z-10" />

          <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            {/* Header */}
            <div className="space-y-2">
              <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-ink/5 border border-hairline">
                <span className="w-2 h-2 rounded-full bg-accent-green animate-pulse" />
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold">
                  NeoBidding · Live
                </span>
              </div>
              <h2
                id="welcome-modal-title"
                className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight"
              >
                Choose Your Workspace Mode
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                Welcome to the British Reverse Auction &amp; Carrier Bidding Engine. Select how you
                would like to initialize this live session:
              </p>
            </div>

            {/* Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Option A: Demo Data */}
              <button
                type="button"
                disabled={isSubmittingMode}
                onClick={() => chooseMode('demo')}
                className="text-left group p-5 rounded-md bg-surface-raised border-2 border-accent-orange/30 hover:border-accent-orange transition-all shadow-card hover:shadow-md disabled:opacity-60 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="p-2 rounded bg-accent-orange/10 text-accent-orange">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-accent-orange/10 text-accent-orange font-semibold">
                      Recommended
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-bold text-ink group-hover:text-accent-orange transition-colors">
                    Explore Demonstration
                  </h3>
                  <p className="text-xs text-muted leading-relaxed">
                    Loads 5 realistic freight RFQs (Scheduled, Active, Anti-Sniping Trigger Window,
                    Closed &amp; Force-Closed) with carriers and bids. You can also add your own RFQs
                    and place live bids.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between text-xs font-mono font-semibold text-accent-orange">
                  {isSubmittingMode && submittingModeTarget === 'demo' ? (
                    <span className="inline-flex items-center space-x-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading demonstration data...</span>
                    </span>
                  ) : (
                    <span>Load Demo Data →</span>
                  )}
                </div>
              </button>

              {/* Option B: Clean Own Use */}
              <button
                type="button"
                disabled={isSubmittingMode}
                onClick={() => chooseMode('own')}
                className="text-left group p-5 rounded-md bg-surface-raised border border-hairline hover:border-ink transition-all shadow-card hover:shadow-md disabled:opacity-60 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="p-2 rounded bg-ink/5 text-ink">
                      <Layers className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-ink/5 text-muted font-semibold">
                      Clean Slate
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-bold text-ink">
                    Use for Your Own
                  </h3>
                  <p className="text-xs text-muted leading-relaxed">
                    Create your own custom RFQs, configure anti-sniping rules, and test bidding from
                    scratch.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between text-xs font-mono font-semibold text-ink">
                  {isSubmittingMode && submittingModeTarget === 'own' ? (
                    <span className="inline-flex items-center space-x-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Preparing clean workspace...</span>
                    </span>
                  ) : (
                    <span>Start Clean Workspace →</span>
                  )}
                </div>
              </button>
            </div>

            {modeError && (
              <div className="p-3 rounded bg-accent-brick/10 border border-accent-brick/30 text-accent-brick text-xs font-mono">
                {modeError}
              </div>
            )}

            {/* 5-minute session notice */}
            <div className="p-3.5 rounded-md bg-accent-amber/10 border border-accent-amber/30 flex items-start space-x-3">
              <Clock className="w-4 h-4 text-accent-amber shrink-0 mt-0.5" />
              <div className="text-xs text-ink/90 leading-relaxed">
                <strong className="font-semibold">5-Minute Session Limit:</strong>{' '}
                Due to cloud hosting limits, each live session runs for <strong>5 minutes</strong>,
                followed by a <strong>1-minute closing reminder</strong> before services pause.
              </div>
            </div>

            {/* Open-source self-hosting footer */}
            <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center space-x-1.5 text-xs font-semibold text-ink">
                  <Terminal className="w-3.5 h-3.5 text-accent-green" />
                  <span>Need unlimited long-term use?</span>
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  This project is open-sourced to the community. Clone the repository and follow the
                  local setup instructions for unlimited use.
                </p>
              </div>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center space-x-1.5 px-3.5 py-2 rounded bg-ink text-surface text-xs font-mono font-semibold hover:bg-ink/90 transition-colors"
              >
                <span>GitHub Setup Guide</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. 5-Minute Elapsed -> 1-Minute Warning Reminder Modal
  if (phase === 'grace' && showWarningModal) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink/30 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="warning-modal-title"
      >
        <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-surface border-2 border-accent-brick/60 rounded-lg shadow-2xl">
          <div className="h-1.5 w-full bg-accent-brick sticky top-0 z-10" />
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center space-x-2.5 text-accent-brick">
              <ShieldAlert className="w-5 h-5" />
              <span className="text-xs font-mono uppercase tracking-wider font-bold">
                5-Minute Limit Reached
              </span>
            </div>

            <h2 id="warning-modal-title" className="text-xl font-serif font-bold text-ink">
              Session Closing in 1 Minute
            </h2>

            <p className="text-xs text-muted leading-relaxed">
              Your 5-minute live evaluation window is complete. Due to cloud hosting limits, all
              live polling and background tasks will automatically close in:
            </p>

            <div className="py-3 px-4 rounded bg-accent-brick/10 border border-accent-brick/20 text-center">
              <span className="font-mono text-3xl font-bold text-accent-brick tabular-nums">
                {formatTimer(remainingSeconds)}
              </span>
              <p className="text-[11px] font-mono text-accent-brick/80 mt-1">
                remaining before workspace locks
              </p>
            </div>

            <button
              type="button"
              onClick={dismissWarningModal}
              className="w-full py-2.5 px-4 rounded bg-ink text-surface text-xs font-mono font-semibold hover:bg-ink/90 transition-colors"
            >
              Finish Up (Continue Final Minute)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Time Over Modal (after 5 + 1 minutes)
  if (phase === 'expired') {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink/45 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expired-modal-title"
      >
        <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-surface border border-hairline rounded-lg shadow-2xl">
          <div className="h-1.5 w-full bg-accent-brick sticky top-0 z-10" />
          <div className="p-5 sm:p-8 space-y-5">
            <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-accent-brick/10 border border-accent-brick/20">
              <Clock className="w-3.5 h-3.5 text-accent-brick" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-accent-brick font-semibold">
                Time Over · Services Paused
              </span>
            </div>

            <div className="space-y-2">
              <h2 id="expired-modal-title" className="text-2xl font-serif font-bold text-ink">
                Your Live Session Has Ended
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                The 5-minute evaluation window and 1-minute closing grace period have concluded.
                Live polling and background services have been paused due to cloud hosting limits.
              </p>
            </div>

            <div className="p-4 rounded-md bg-bg border border-hairline space-y-2">
              <div className="flex items-center space-x-2 text-xs font-semibold text-ink">
                <Database className="w-4 h-4 text-accent-green" />
                <span>Run Unlimited Locally</span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                NeoBidding is open-sourced to the community. Set it up locally from the repository
                instructions for unlimited, uninterrupted auctions.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center space-x-2 py-2.5 px-4 rounded bg-ink text-surface text-xs font-mono font-semibold hover:bg-ink/90 transition-colors"
              >
                <span>Open GitHub Repository</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
