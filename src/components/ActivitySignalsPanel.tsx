import { Sparkles } from 'lucide-react';
import type { TokenMetrics } from '../../shared/types.ts';
import { formatPct, formatUsd, regimeMeta } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface ActivitySignalsPanelProps {
  tokens: TokenMetrics[];
  onSelectToken: (token: TokenMetrics) => void;
  onNavigate: (section: NavSection) => void;
}

export function ActivitySignalsPanel({
  tokens,
  onSelectToken,
  onNavigate,
}: ActivitySignalsPanelProps) {
  // Select 3 distinct investigative signals:
  // 1. Largest dormant or KYC-gated supply
  // 2. Highest daily turnover active token
  // 3. Highest slippage / thin-depth or liquid-quiet disparity
  const dormantTop = [...tokens]
    .filter((t) => t.activityRegime === 'dormant')
    .sort((a, b) => b.issuedValueUsd - a.issuedValueUsd)[0];

  const activeTop = [...tokens]
    .filter((t) => t.activityRegime === 'active-trading')
    .sort((a, b) => b.turnoverRatio - a.turnoverRatio)[0];

  const quietOrThin = [...tokens]
    .filter((t) => t.id !== dormantTop?.id && t.id !== activeTop?.id)
    .sort((a, b) => b.issuedValueUsd - a.issuedValueUsd)[0];

  const flagged = [dormantTop, quietOrThin, activeTop].filter(
    (t): t is TokenMetrics => Boolean(t),
  );

  return (
    <div className="card">
      <div className="card-head" style={{ justifyContent: 'flex-start', alignItems: 'center' }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: '#D5F654',
            color: '#121311',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Sparkles size={16} strokeWidth={2.1} />
        </div>
        <div>
          <h2 className="card-title">Activity signals</h2>
          <p className="card-sub">Auto-flagged · turnover + pool depth</p>
        </div>
      </div>

      <div className="inset-list">
        {flagged.map((token) => {
          const meta = regimeMeta(token.activityRegime);
          const rightVal =
            token.activityRegime === 'active-trading'
              ? formatPct(token.turnoverRatio, true)
              : formatUsd(token.issuedValueUsd);
          const rightCap =
            token.activityRegime === 'active-trading' ? 'daily turnover' : 'issued supply';

          return (
            <div
              key={token.id}
              className="inset-row"
              onClick={() => onSelectToken(token)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectToken(token);
              }}
            >
              <div className="inset-left">
                <div className="ticker-thumb">{token.underlyingTicker}</div>
                <div className="inset-meta">
                  <div className="inset-name">{token.symbol}</div>
                  <div className="inset-sub">
                    {token.chainName} · {formatUsd(token.volume24hUsd)} vol
                  </div>
                </div>
              </div>

              <div className="inset-right">
                <span className={meta.pillClass}>
                  <span className="pill-dot" />
                  {meta.label}
                </span>
                <div style={{ textAlign: 'right' }}>
                  <div className="tabular" style={{ fontWeight: 700, fontSize: 13 }}>
                    {rightVal}
                  </div>
                  <div style={{ fontSize: 11, color: '#9A9D98' }}>{rightCap}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dual-btn-row">
        <button
          type="button"
          className="btn-outline"
          onClick={() => onNavigate('underlying')}
        >
          Compare stocks
        </button>
        <button
          type="button"
          className="btn-solid"
          onClick={() => onNavigate('chains')}
        >
          Inspect chains
        </button>
      </div>
    </div>
  );
}
