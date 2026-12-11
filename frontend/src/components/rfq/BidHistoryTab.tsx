import React, { useState } from 'react';
import type { Bid, Currency as CurrencyType } from '../../api/types';
import { Currency } from '../common/Currency';
import { useIsMobile } from '../../hooks/useIsMobile';

interface BidHistoryTabProps {
  bids: Bid[];
  currency: CurrencyType;
}

export const BidHistoryTab: React.FC<BidHistoryTabProps> = ({
  bids = [],
  currency,
}) => {
  const [sortBy, setSortBy] = useState<'PRICE' | 'TIME'>('TIME');
  const isMobile = useIsMobile();

  const safeBids = Array.isArray(bids) ? bids : [];
  const sortedBids = [...safeBids].sort((a, b) => {
    if (sortBy === 'PRICE') {
      return parseFloat(a.total_price) - parseFloat(b.total_price);
    } else {
      return new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime();
    }
  });

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="font-mono text-muted">
          Showing <strong className="text-ink font-semibold">{bids.length}</strong> submitted quotes
        </span>
        <div className="flex items-center space-x-1 bg-surface border border-hairline p-0.5 rounded w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSortBy('TIME')}
            className={`flex-1 sm:flex-none px-2.5 py-1.5 sm:py-1 rounded text-[11px] sm:text-xs font-mono transition-colors whitespace-nowrap ${
              sortBy === 'TIME'
                ? 'bg-ink text-surface font-semibold shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            Sort by Time (Newest)
          </button>
          <button
            type="button"
            onClick={() => setSortBy('PRICE')}
            className={`flex-1 sm:flex-none px-2.5 py-1.5 sm:py-1 rounded text-[11px] sm:text-xs font-mono transition-colors whitespace-nowrap ${
              sortBy === 'PRICE'
                ? 'bg-ink text-surface font-semibold shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            Sort by Price (Lowest)
          </button>
        </div>
      </div>

      {isMobile ? (
        <div className="space-y-2.5">
          {sortedBids.length === 0 ? (
            <div className="py-8 px-4 text-center font-mono text-xs text-muted border border-hairline rounded bg-surface shadow-subtle">
              No bids have been submitted yet.
            </div>
          ) : (
            sortedBids.map((bid, index) => (
              <div
                key={bid.id}
                className="p-3.5 rounded border border-hairline bg-surface shadow-subtle space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono text-muted block">Quote #{index + 1}</span>
                    <div className="font-semibold text-sm text-ink break-words">
                      {bid.carrier_name}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-mono text-muted uppercase block">Total</span>
                    <span className="font-mono font-bold text-base text-ink">
                      <Currency amount={bid.total_price} currency={currency} />
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-2 rounded bg-bg/50 border border-hairline/60 text-[11px] font-mono">
                  <div>
                    <span className="text-[10px] text-muted uppercase block">Freight</span>
                    <span className="font-semibold text-ink">
                      <Currency amount={bid.freight_charges} currency={currency} />
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted uppercase block">Origin</span>
                    <span className="font-semibold text-ink">
                      <Currency amount={bid.origin_charges} currency={currency} />
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted uppercase block">Dest</span>
                    <span className="font-semibold text-ink">
                      <Currency amount={bid.destination_charges} currency={currency} />
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono text-muted">
                  <span>
                    Transit: <strong className="text-ink">{bid.transit_time_days}d</strong> • Validity:{' '}
                    <strong className="text-ink">{bid.quote_validity_days}d</strong>
                  </span>
                  <span>
                    {new Date(bid.submitted_at).toISOString().replace('T', ' ').substring(0, 19)} UTC
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Table */
        <div className="overflow-x-auto border border-hairline rounded bg-surface shadow-subtle">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-hairline bg-bg/60 font-mono text-muted uppercase tracking-wider">
              <th className="py-2.5 px-3 w-12">#</th>
              <th className="py-2.5 px-4">Carrier Name</th>
              <th className="py-2.5 px-4 text-right">Total Price</th>
              <th className="py-2.5 px-3 text-right">Freight</th>
              <th className="py-2.5 px-3 text-right">Origin</th>
              <th className="py-2.5 px-3 text-right">Destination</th>
              <th className="py-2.5 px-3 text-center">Transit</th>
              <th className="py-2.5 px-3 text-center">Validity</th>
              <th className="py-2.5 px-4 text-right">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {sortedBids.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center font-mono text-muted">
                  No bids have been submitted yet.
                </td>
              </tr>
            ) : (
              sortedBids.map((bid, index) => (
                <tr key={bid.id} className="hover:bg-bg/40 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-muted">{index + 1}</td>
                  <td className="py-2.5 px-4 font-semibold text-ink">{bid.carrier_name}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-ink">
                    <Currency amount={bid.total_price} currency={currency} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <Currency amount={bid.freight_charges} currency={currency} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <Currency amount={bid.origin_charges} currency={currency} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <Currency amount={bid.destination_charges} currency={currency} />
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono">{bid.transit_time_days}d</td>
                  <td className="py-2.5 px-3 text-center font-mono">{bid.quote_validity_days}d</td>
                  <td className="py-2.5 px-4 text-right font-mono text-muted">
                    {new Date(bid.submitted_at).toISOString().replace('T', ' ').substring(0, 19)} UTC
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
};

