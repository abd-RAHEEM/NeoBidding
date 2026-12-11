import React from 'react';
import type { SupplierRanking, Currency as CurrencyType } from '../../api/types';
import { Currency } from '../common/Currency';
import { Badge } from '../common/Badge';
import { useIsMobile } from '../../hooks/useIsMobile';

interface SupplierRankingTabProps {
  rankings: SupplierRanking[];
  currency: CurrencyType;
}

export const SupplierRankingTab: React.FC<SupplierRankingTabProps> = ({
  rankings,
  currency,
}) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className="space-y-2.5">
        {(rankings || []).map((row: any) => {
          const hasBid = !row.no_bid && (row.total_price !== null && row.total_price !== undefined || row.best_bid);
          if (!hasBid) {
            return (
              <div
                key={row.supplier_id}
                className="p-3.5 rounded border border-hairline bg-surface/60 opacity-60"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-muted truncate">
                      {row.supplier_name || row.carrier_name}
                    </div>
                    {row.supplier_code && (
                      <div className="text-[10px] font-mono text-muted/80">{row.supplier_code}</div>
                    )}
                  </div>
                  <span className="text-[11px] font-mono italic text-muted shrink-0">
                    No bid yet (Invited)
                  </span>
                </div>
              </div>
            );
          }

          const bid = row.best_bid || row;
          const isL1 = row.rank === 1 || row.is_l1;

          return (
            <div
              key={row.supplier_id}
              className={`p-3.5 rounded border shadow-subtle space-y-2.5 ${
                isL1
                  ? 'border-accent-green/40 bg-accent-green/[0.04]'
                  : 'border-hairline bg-surface'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    {isL1 ? (
                      <Badge variant="l1" className="text-[10px]">
                        L1
                      </Badge>
                    ) : (
                      <span className="text-xs font-mono font-bold text-muted">#{row.rank}</span>
                    )}
                    {isL1 && (
                      <span className="text-accent-green text-[10px] font-mono font-bold">
                        ★ LOWEST
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-sm text-ink break-words">
                    {row.supplier_name}
                  </div>
                  {row.supplier_code && (
                    <div className="text-[10px] font-mono text-muted">{row.supplier_code}</div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] font-mono text-muted uppercase block">Total</span>
                  <span className={`font-mono font-bold text-base ${isL1 ? 'text-accent-green' : 'text-ink'}`}>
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

              <div className="flex items-center justify-between text-[11px] font-mono text-muted">
                <span>
                  Transit: <strong className="text-ink">{bid.transit_time_days}d</strong> • Validity:{' '}
                  <strong className="text-ink">{bid.quote_validity_days}d</strong>
                </span>
                <span>{new Date(bid.submitted_at).toTimeString().substring(0, 8)} UTC</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-hairline rounded bg-surface shadow-subtle">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-hairline bg-bg/60 font-mono text-muted uppercase tracking-wider">
            <th className="py-2.5 px-3 w-16">Rank</th>
            <th className="py-2.5 px-4">Carrier / Supplier</th>
            <th className="py-2.5 px-4 text-right">Total Price</th>
            <th className="py-2.5 px-3 text-right">Freight</th>
            <th className="py-2.5 px-3 text-right">Origin</th>
            <th className="py-2.5 px-3 text-right">Destination</th>
            <th className="py-2.5 px-3 text-center">Transit</th>
            <th className="py-2.5 px-3 text-center">Validity</th>
            <th className="py-2.5 px-4 text-right">Best Quote Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {(rankings || []).map((row: any) => {
            const hasBid = !row.no_bid && (row.total_price !== null && row.total_price !== undefined || row.best_bid);
            if (!hasBid) {
              return (
                <tr key={row.supplier_id} className="opacity-50 hover:opacity-75 transition-opacity bg-bg/20">
                  <td className="py-3 px-3 font-mono text-muted text-center">—</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-muted">{row.supplier_name || row.carrier_name}</div>
                    <div className="text-[10px] font-mono text-muted/80">{row.supplier_code || ''}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono italic text-muted" colSpan={7}>
                    No bid submitted yet (Invited)
                  </td>
                </tr>
              );
            }

            const bid = row.best_bid || row;
            const isL1 = row.rank === 1 || row.is_l1;

            return (
              <tr
                key={row.supplier_id}
                className={`hover:bg-bg/40 transition-colors ${
                  isL1 ? 'bg-accent-green/[0.04]' : ''
                }`}
              >
                <td className="py-3 px-3 font-mono font-bold">
                  {isL1 ? (
                    <Badge variant="l1" className="text-[10px]">
                      L1
                    </Badge>
                  ) : (
                    <span className="text-muted pl-1.5">#{row.rank}</span>
                  )}
                </td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-ink flex items-center gap-1.5">
                    {row.supplier_name}
                    {isL1 && (
                      <span className="text-accent-green text-[10px] font-mono font-bold">
                        ★ LOWEST
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-muted">{row.supplier_code}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-sm">
                  <span className={isL1 ? 'text-accent-green' : 'text-ink'}>
                    <Currency amount={bid.total_price} currency={currency} />
                  </span>
                </td>
                <td className="py-3 px-3 text-right">
                  <Currency amount={bid.freight_charges} currency={currency} />
                </td>
                <td className="py-3 px-3 text-right">
                  <Currency amount={bid.origin_charges} currency={currency} />
                </td>
                <td className="py-3 px-3 text-right">
                  <Currency amount={bid.destination_charges} currency={currency} />
                </td>
                <td className="py-3 px-3 text-center font-mono">
                  {bid.transit_time_days}d
                </td>
                <td className="py-3 px-3 text-center font-mono">
                  {bid.quote_validity_days}d
                </td>
                <td className="py-3 px-4 text-right font-mono text-[11px] text-muted">
                  {new Date(bid.submitted_at).toTimeString().substring(0, 8)} UTC
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

