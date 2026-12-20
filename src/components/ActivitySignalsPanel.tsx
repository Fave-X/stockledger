import { Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import type { TokenMetrics } from '../../shared/types.ts';
import { formatBps, formatPct, formatUsd, regimeMeta } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';
import { TokenThumb } from './TokenThumb.tsx';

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
  const depegTop = [...tokens]
    .filter((t) => t.spreadBps !== null && t.liquidityUsd >= 25_000)
    .sort((a, b) => Math.abs(b.spreadBps ?? 0) - Math.abs(a.spreadBps ?? 0))[0];

  const dormantTop = [...tokens]
    .filter((t) => t.activityRegime === 'dormant' && t.id !== depegTop?.id)
    .sort((a, b) => b.issuedValueUsd - a.issuedValueUsd)[0];

  const activeTop = [...tokens]
    .filter(
      (t) =>
        t.activityRegime === 'active-trading' &&
        t.id !== depegTop?.id &&
        t.id !== dormantTop?.id,
    )
    .sort((a, b) => b.turnoverRatio - a.turnoverRatio)[0];

  const quietOrThin = [...tokens]
    .filter((t) => t.id !== depegTop?.id && t.id !== dormantTop?.id && t.id !== activeTop?.id)
    .sort((a, b) => b.issuedValueUsd - a.issuedValueUsd)[0];

  const flagged = [depegTop, dormantTop, activeTop, quietOrThin]
    .filter((t): t is TokenMetrics => Boolean(t))
    .slice(0, 3);

  return (
    <div className="card">
      <div className="card-head" style={{ justifyContent: 'flex-start', alignItems: 'center' }}>
        <motion.div
          animate={{ rotate: [0, 8, -5, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 3.8, repeat: Infinity, repeatDelay: 2.2 }}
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
        </motion.div>
        <div>
          <h2 className="card-title">Activity signals</h2>
          <p className="card-sub">Auto-flagged · turnover + pool depth</p>
        </div>
      </div>

      <div className="inset-list">
        {flagged.map((token, idx) => {
          const meta = regimeMeta(token.activityRegime);
          const isDepegFlag = token.id === depegTop?.id && token.spreadBps !== null;
          const rightVal = isDepegFlag
            ? formatBps(token.spreadBps)
            : token.activityRegime === 'active-trading'
              ? formatPct(token.turnoverRatio, true)
              : formatUsd(token.issuedValueUsd);
          const rightCap = isDepegFlag
            ? 'vs. TradFi'
            : token.activityRegime === 'active-trading'
              ? 'daily turnover'
              : 'issued supply';
          const meterPct =
            token.activityRegime === 'active-trading'
              ? Math.min(100, Math.max(12, token.turnoverRatio * 200))
              : Math.min(100, Math.max(4, token.liquidityDepthRatio * 400));

          return (
            <motion.div
              key={token.id}
              className="inset-row"
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.34, delay: 0.1 + idx * 0.07, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ x: 3, transition: { duration: 0.14 } }}
              whileTap={{ scale: 0.99 }}
              onClick={() => onSelectToken(token)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectToken(token);
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div className="inset-left">
                  <TokenThumb logo={token.logo} ticker={token.underlyingTicker} />
                  <div className="inset-meta">
                    <div className="inset-name">{token.symbol}</div>
                    <div className="inset-sub">
                      {token.chainName} · {formatUsd(token.volume24hUsd)} vol
                    </div>
                  </div>
                </div>

                <div className="inset-right">
                  <span className={meta.pillClass}>
                    <span
                      className={`pill-dot ${
                        token.activityRegime === 'active-trading' ||
                        token.activityRegime === 'dormant'
                          ? 'pill-pulse-dot'
                          : ''
                      }`}
                    />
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

              <div className="signal-meter">
                <motion.div
                  className="signal-meter-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${meterPct}%` }}
                  transition={{ duration: 0.75, delay: 0.25 + idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  style={{ background: meta.color }}
                />
              </div>
            </motion.div>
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
