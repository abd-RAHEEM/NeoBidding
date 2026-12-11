import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useServerClock } from '../../hooks/useServerClock';
import { useSessionGuard } from '../../context/SessionGuardContext';

function formatSessionCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const Header: React.FC = () => {
  const location = useLocation();
  const { utcString } = useServerClock();
  const { isGuardEnabled, phase, remainingSeconds, mode } = useSessionGuard();

  return (
    <header className="border-b border-hairline bg-surface sticky top-0 z-50 shadow-subtle">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <Link to="/" className="flex items-center space-x-1.5 sm:space-x-2 group min-w-0">
            <span className="text-lg sm:text-xl shrink-0">⚖️</span>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-ink group-hover:text-accent-orange transition-colors truncate">
                  NEOBIDDING
                </span>
                <span className="hidden sm:inline-block text-[10px] uppercase font-mono tracking-widest px-1.5 py-0.5 rounded bg-ink/5 text-muted border border-hairline">
                  Trading Desk
                </span>
              </div>
              <p className="text-[11px] text-muted -mt-0.5 hidden sm:block">
                British Reverse Auction & Carrier Bidding Engine
              </p>
            </div>
          </Link>
        </div>

        {/* Server Clock Sync + Optional Session Guard Timer */}
        <div className="hidden md:flex items-center space-x-2">
          <div className="flex items-center space-x-2 px-3 py-1 rounded-full bg-bg border border-hairline">
            <span className="w-2 h-2 rounded-full bg-accent-green animate-pulse" />
            <span className="text-xs font-mono text-muted tracking-tight">
              SERVER CLOCK: <strong className="text-ink font-semibold tabular-nums">{utcString}</strong>
            </span>
          </div>

          {isGuardEnabled && (phase === 'active' || phase === 'grace') && (
            <div
              className={`flex items-center space-x-1.5 px-3 py-1 rounded-full border text-xs font-mono font-semibold tabular-nums ${
                phase === 'grace'
                  ? 'bg-accent-brick/10 border-accent-brick/40 text-accent-brick animate-pulse'
                  : 'bg-accent-amber/10 border-accent-amber/30 text-accent-amber'
              }`}
              title={`Active ${mode === 'demo' ? 'Demo' : 'Own'} Session`}
            >
              <span>{phase === 'grace' ? 'CLOSING IN:' : 'SESSION:'}</span>
              <span>{formatSessionCountdown(remainingSeconds)}</span>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          <Link
            to="/"
            className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-mono font-medium transition-all ${
              location.pathname === '/'
                ? 'bg-ink text-surface shadow-sm'
                : 'text-muted hover:text-ink hover:bg-bg'
            }`}
          >
            Auctions
          </Link>
          <Link
            to="/rfqs/new"
            className={`px-2.5 sm:px-3.5 py-1.5 rounded text-xs font-mono font-semibold transition-all inline-flex items-center space-x-1 sm:space-x-1.5 whitespace-nowrap ${
              location.pathname === '/rfqs/new'
                ? 'bg-accent-orange text-white shadow-sm'
                : 'bg-accent-orange/10 text-accent-orange hover:bg-accent-orange hover:text-white'
            }`}
          >
            <span>+</span>
            <span>Create RFQ</span>
          </Link>
        </nav>
      </div>

      {/* Mobile Server Clock & Session Timer Strip */}
      <div className="md:hidden border-t border-hairline/70 bg-bg/60 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center space-x-1.5 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse shrink-0" />
          <span className="text-muted truncate">
            UTC: <strong className="text-ink font-semibold tabular-nums">{utcString}</strong>
          </span>
        </div>

        {isGuardEnabled && (phase === 'active' || phase === 'grace') && (
          <div
            className={`flex items-center space-x-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold tabular-nums shrink-0 ${
              phase === 'grace'
                ? 'bg-accent-brick/10 border-accent-brick/40 text-accent-brick animate-pulse'
                : 'bg-accent-amber/10 border-accent-amber/30 text-accent-amber'
            }`}
            title={`Active ${mode === 'demo' ? 'Demo' : 'Own'} Session`}
          >
            <span>{phase === 'grace' ? 'CLOSING:' : 'SESSION:'}</span>
            <span>{formatSessionCountdown(remainingSeconds)}</span>
          </div>
        )}
      </div>
    </header>
  );
};

