import { Activity, ArrowUpRight, Coins, Droplets, Wallet } from 'lucide-react';
import type { OverviewSummary } from '../../shared/types.ts';
import { formatCompactNumber, formatPct } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface SignalStripProps {
  summary: OverviewSummary;
  onNavigate: (section: NavSection) => void;
}

export function SignalStrip({ summary, onNavigate }: SignalStripProps) {
  const issued = formatCompactNumber(summary.totalIssuedValueUsd);
  const volume = formatCompactNumber(summary.totalVolume24hUsd);
  const liquidity = formatCompactNumber(summary.totalLiquidityUsd);

  return (
    <section className="kpi-row" aria-label="Core supply and activity metrics">
      {/* Card 1: Featured Dark Obsidian Card */}
      <div className="kpi-card hero-dark">
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Coins size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">Issued supply</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('issuers')}
            aria-label="Inspect issuers"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{issued.num}</span>
          <span className="kpi-unit">{issued.unit} USD</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-lime-dark">
              {summary.totalDeployments} tokens
            </span>
            <span className="kpi-sub-text">across {summary.activeChains} chains</span>
          </div>

          <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
            <path
              d="M2 20 L14 15 L24 17 L36 10 L48 12 L62 3"
              fill="none"
              stroke="#D5F654"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Card 2: 24h DEX Volume */}
      <div className="kpi-card">
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Activity size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">24h DEX volume</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('chains')}
            aria-label="Inspect chains"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{volume.num}</span>
          <span className="kpi-unit">{volume.unit}</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-active">
              {formatPct(summary.aggregateTurnoverPct)}
            </span>
            <span className="kpi-sub-text">daily turnover</span>
          </div>

          <svg width="60" height="26" viewBox="0 0 60 26" aria-hidden="true">
            <rect x="2" y="15" width="7" height="11" rx="2" fill="#E3E6E1" />
            <rect x="12" y="11" width="7" height="15" rx="2" fill="#DCE2DA" />
            <rect x="22" y="13" width="7" height="13" rx="2" fill="#D5DDD3" />
            <rect x="32" y="8" width="7" height="18" rx="2" fill="#C9D8C5" />
            <rect x="42" y="5" width="7" height="21" rx="2" fill="#9ED3AE" />
            <rect x="52" y="2" width="7" height="24" rx="2" fill="#16A34A" />
          </svg>
        </div>
      </div>

      {/* Card 3: DEX Liquidity */}
      <div className="kpi-card">
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Droplets size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">DEX liquidity</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('underlying')}
            aria-label="Compare by underlying"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{liquidity.num}</span>
          <span className="kpi-unit">{liquidity.unit}</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-active">
              {formatPct(summary.aggregateDepthPct)}
            </span>
            <span className="kpi-sub-text">of issued supply</span>
          </div>

          <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
            <path
              d="M2 16 L14 14 L26 11 L38 13 L50 7 L62 4"
              fill="none"
              stroke="#16A34A"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Card 4: Idle / Low-Velocity Supply */}
      <div className="kpi-card">
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Wallet size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">Idle / gated supply</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('sources')}
            aria-label="View methodology"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{summary.dormantSupplySharePct.toFixed(1)}</span>
          <span className="kpi-unit">% share</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-dormant">
              &lt;0.5%
            </span>
            <span className="kpi-sub-text">daily turnover</span>
          </div>

          <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
            <path
              d="M2 20 L14 17 L26 18 L38 12 L50 13 L62 4"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
