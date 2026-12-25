import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Layers,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  POOL_CONCENTRATION_SNAPSHOT,
  type BnbFlagshipRow,
} from '../data/poolConcentrationSnapshot.ts';
import type { OverviewResponse } from '../../shared/types.ts';
import type { NavSection } from './Sidebar.tsx';

interface BnbMarketLeakLabViewProps {
  overview: OverviewResponse | null;
  onNavigate: (section: NavSection) => void;
}

type ScopeMode = 'bnb' | 'all-chains';

const ORDER_PRESETS = [50_000, 100_000, 250_000, 500_000, 1_000_000];
const COPY_REACTIONS = [
  { id: '0', label: '0% (pool impact only)', perStepPct: 0 },
  { id: '1.5', label: '1.5% / step copy-trade', perStepPct: 1.5 },
  { id: '3', label: '3.0% / step copy-trade', perStepPct: 3.0 },
];

function fmtUsd(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '—';
  if (compact) {
    if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
    if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
    if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  }
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

function shortAddr(addr: string): string {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function computePoolImpactPct(tradeUsd: number, poolLiquidityUsd: number): number | null {
  if (poolLiquidityUsd < 100) return null;
  const oneSide = poolLiquidityUsd / 2;
  return (tradeUsd / (oneSide + tradeUsd)) * 100;
}

export function BnbMarketLeakLabView({ overview, onNavigate }: BnbMarketLeakLabViewProps) {
  const snapshot = POOL_CONCENTRATION_SNAPSHOT;
  const [scope, setScope] = useState<ScopeMode>('bnb');
  const [selectedId, setSelectedId] = useState<string>(
    snapshot.bnbFlagships.find((r) => r.symbol === 'NVDAB')?.id ??
      snapshot.bnbFlagships[0]?.id ??
      '',
  );
  const [orderSizeUsd, setOrderSizeUsd] = useState<number>(250_000);
  const [reactionId, setReactionId] = useState<string>('1.5');
  const simRef = useRef<HTMLElement | null>(null);

  // Merge any fresher live overview numbers if the backend API is running
  const bnbRows: BnbFlagshipRow[] = useMemo(() => {
    if (!overview) return snapshot.bnbFlagships;
    const liveMap = new Map(
      overview.tokens
        .filter((t) => t.chainId === 'bnb')
        .map((t) => [t.address.toLowerCase(), t]),
    );
    return snapshot.bnbFlagships.map((row) => {
      const live = liveMap.get(row.address.toLowerCase());
      if (!live || live.priceUsd <= 0) return row;
      const top = live.pools[0];
      return {
        ...row,
        totalSupply: live.totalSupply > 0 ? live.totalSupply : row.totalSupply,
        priceUsd: live.priceUsd,
        tradFiPriceUsd: live.tradFiPriceUsd ?? row.tradFiPriceUsd,
        spreadBps: live.spreadBps !== null ? Math.round(live.spreadBps) : row.spreadBps,
        issuedValueUsd: Math.round(live.issuedValueUsd || row.issuedValueUsd),
        topPoolDex: top?.dexId ?? row.topPoolDex,
        topPoolQuote: top?.quoteSymbol ?? row.topPoolQuote,
        topPoolLiquidityUsd: top ? Math.round(top.liquidityUsd) : row.topPoolLiquidityUsd,
        totalLiquidityUsd:
          live.liquidityUsd > 0 ? Math.round(live.liquidityUsd) : row.totalLiquidityUsd,
        volume24hUsd: live.volume24hUsd > 0 ? Math.round(live.volume24hUsd) : row.volume24hUsd,
      };
    });
  }, [overview, snapshot.bnbFlagships]);

  const activeStock = bnbRows.find((r) => r.id === selectedId) ?? bnbRows[0];
  const reaction = COPY_REACTIONS.find((r) => r.id === reactionId) ?? COPY_REACTIONS[1];

  const sim = useMemo(() => {
    if (!activeStock) return null;
    const topLiq = activeStock.topPoolLiquidityUsd;
    const oneShotImpactPct = computePoolImpactPct(orderSizeUsd, topLiq);
    const oneShotExtraUsd =
      oneShotImpactPct !== null ? (oneShotImpactPct / 100) * orderSizeUsd : null;

    const clipUsd = orderSizeUsd / 5;
    const baseClipImpactPct = computePoolImpactPct(clipUsd, topLiq) ?? 0;

    const oneShotPoolTooSmall = orderSizeUsd > topLiq;
    const clipPoolTooSmall = clipUsd > topLiq / 2;

    const steps = [1, 2, 3, 4, 5].map((stepNum) => {
      const publicBalanceAfter = clipUsd * stepNum;
      // Step 1 tips off watchers after it lands; Steps 2..5 face compounding copy-trade drift
      const copyDriftPct = stepNum === 1 ? 0 : reaction.perStepPct * (stepNum - 1);
      // Exact fraction of order value lost: 1 - (1 - impact) / (1 + drift), strictly in [0, 100%)
      const retainedFraction =
        (1 - baseClipImpactPct / 100) * (1 / (1 + copyDriftPct / 100));
      const stepTotalPenaltyPct = Math.min(99.99, (1 - retainedFraction) * 100);
      const stepExtraUsd = (stepTotalPenaltyPct / 100) * clipUsd;
      const copyOnlyLostFraction = 1 - 1 / (1 + copyDriftPct / 100);
      return {
        stepNum,
        clipUsd,
        publicBalanceAfter,
        copyDriftPct,
        baseClipImpactPct,
        stepTotalPenaltyPct,
        stepExtraUsd,
        copyOnlyExtraUsd: copyOnlyLostFraction * clipUsd,
      };
    });

    const fiveStepPublicExtraUsd = steps.reduce((acc, s) => acc + s.stepExtraUsd, 0);
    const fiveStepPublicPenaltyPct = (fiveStepPublicExtraUsd / orderSizeUsd) * 100;
    const copyTradeOnlyLeakUsd = steps.reduce((acc, s) => acc + s.copyOnlyExtraUsd, 0);

    return {
      oneShotImpactPct,
      oneShotExtraUsd,
      oneShotPoolTooSmall,
      clipPoolTooSmall,
      clipUsd,
      baseClipImpactPct,
      steps,
      fiveStepPublicExtraUsd,
      fiveStepPublicPenaltyPct,
      copyTradeOnlyLeakUsd,
    };
  }, [activeStock, orderSizeUsd, reaction.perStepPct]);

  const maxBucketPct = Math.max(1, ...snapshot.buckets.map((b) => b.sharePct));
  const measuredDate = new Date(snapshot.measuredAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  function jumpToSimulator(stockId: string) {
    setSelectedId(stockId);
    simRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="bl-root">
      {/* Hero Banner */}
      <section className="bl-hero" aria-labelledby="bl-hero-title">
        <div className="bl-hero-copy">
          <div className="bl-eyebrow">
            <BarChart3 size={13} />
            <span>Address-Pinned Public Market Proof · Saved Repeatable Dataset</span>
          </div>
          <h2 id="bl-hero-title" className="bl-hero-title">
            Why big stock buyers cannot clear in one swap — and why they must hide multi-step plans.
          </h2>
          <p className="bl-hero-sub">
            Most tokenised stock trading pools are tiny. Even on BNB Chain’s flagship pools, a large
            order moves the price sharply in one shot, forcing funds to split buys across multiple
            steps. In public, every mined step exposes your growing balance and invites copy-traders
            to buy ahead of you.
          </p>

          <div className="bl-controls-row">
            <button
              type="button"
              className={`bl-scope-btn ${scope === 'bnb' ? 'active' : ''}`}
              aria-pressed={scope === 'bnb'}
              onClick={() => setScope('bnb')}
            >
              <ShieldCheck size={15} />
              <span>BNB Chain (Default · {bnbRows.length} Official Contracts)</span>
            </button>
            <button
              type="button"
              className={`bl-scope-btn ${scope === 'all-chains' ? 'active' : ''}`}
              aria-pressed={scope === 'all-chains'}
              onClick={() => setScope('all-chains')}
            >
              <Layers size={15} />
              <span>Compare All {snapshot.byChain.length} Chains</span>
            </button>
            <button
              type="button"
              className="cta-obsidian bl-lime-cta"
              onClick={() => onNavigate('confidential')}
            >
              <span>Launch a Private Buying Plan</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="bl-kpi-panel">
          <div className="bl-kpi-tile">
            <span className="bl-kpi-k">Real pools indexed by our script</span>
            <strong className="bl-kpi-v tabular">
              {snapshot.totalPoolsIndexed.toLocaleString('en-US')}
            </strong>
            <span className="bl-kpi-note">
              Across {snapshot.tokensScanned} verified token deployments
            </span>
          </div>
          <div className="bl-kpi-tile">
            <span className="bl-kpi-k">Inactive or tiny pools</span>
            <strong className="bl-kpi-v bl-amber tabular">{snapshot.dustSharePct}%</strong>
            <span className="bl-kpi-note">Under $10K depth or under $100 daily trades</span>
          </div>
          <div className="bl-kpi-tile">
            <span className="bl-kpi-k">Typical (median) pool size</span>
            <strong className="bl-kpi-v tabular">{fmtUsd(snapshot.medianPoolLiquidityUsd)}</strong>
            <span className="bl-kpi-note">
              Average: {fmtUsd(snapshot.avgPoolLiquidityUsd)} per pool
            </span>
          </div>
          <div className="bl-kpi-tile">
            <span className="bl-kpi-k">Global market benchmark</span>
            <strong className="bl-kpi-v tabular">
              {snapshot.externalBenchmark.totalPools.toLocaleString('en-US')} pools
            </strong>
            <span className="bl-kpi-note">
              ~{fmtUsd(snapshot.externalBenchmark.avgPoolLiquidityUsd, true)} avg · ~
              {snapshot.externalBenchmark.inactiveDustSharePct}%+ inactive
            </span>
          </div>
        </div>
      </section>

      {/* Pool Concentration Receipt */}
      <section className="card bl-section" aria-labelledby="bl-conc-title">
        <div className="bl-section-head">
          <div>
            <h3 id="bl-conc-title" className="bl-card-title">
              Where the Trading Depth Actually Sits
            </h3>
            <p className="bl-card-sub">
              Measured on <strong>{measuredDate}</strong> by our repeatable census script (
              <code>scripts/build-pool-concentration.mjs</code>) across real DEX pools — not live
              browser scraping. Extreme broken-price outliers and spam reverse pairs are excluded.
            </p>
          </div>
          <span className="bl-receipt-chip">
            Active: {snapshot.activePoolsCount.toLocaleString('en-US')} /{' '}
            {snapshot.totalPoolsIndexed.toLocaleString('en-US')} pools
          </span>
        </div>

        <div className="bl-buckets">
          {snapshot.buckets.map((bucket) => {
            const widthPct = Math.max(2, (bucket.sharePct / maxBucketPct) * 100);
            const isTiny = bucket.id === 'under-1k' || bucket.id === '1k-10k';
            return (
              <div key={bucket.id} className="bl-bucket-row">
                <div className="bl-bucket-label">{bucket.label}</div>
                <div className="bl-bucket-track" aria-hidden="true">
                  <div
                    className={`bl-bucket-fill ${isTiny ? 'dust' : 'deep'}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="bl-bucket-stats tabular">
                  <strong>{bucket.poolCount.toLocaleString('en-US')}</strong> ({bucket.sharePct}%)
                </div>
                <div className="bl-bucket-liq tabular">{fmtUsd(bucket.liquidityUsd, true)}</div>
              </div>
            );
          })}
        </div>

        <p className="bl-footnote">
          External reference: {snapshot.externalBenchmark.source} reports{' '}
          {snapshot.externalBenchmark.tokenizedStocks.toLocaleString('en-US')} tokenised stocks
          across {snapshot.externalBenchmark.issuers} issuers, {snapshot.externalBenchmark.chains}{' '}
          chains, and {snapshot.externalBenchmark.totalPools.toLocaleString('en-US')} pools holding{' '}
          {fmtUsd(snapshot.externalBenchmark.totalLiquidityUsd, true)} total depth.
        </p>
      </section>

      {/* Chain Scope View: Either All 6 Chains Comparison OR Flagship BNB Contracts */}
      {scope === 'all-chains' ? (
        <section className="card bl-section" aria-labelledby="bl-chains-title">
          <div className="bl-section-head">
            <div>
              <h3 id="bl-chains-title" className="bl-card-title">
                Compare All Chains (Saved Pool Census)
              </h3>
              <p className="bl-card-sub">
                Your 5 earlier blockchains stay intact right alongside BNB Chain so you can compare
                real pool depth and inactive dust share across networks.
              </p>
            </div>
            <button
              type="button"
              className="cd-secondary-btn"
              onClick={() => onNavigate('overview')}
            >
              Open Full Multi-Chain Table
            </button>
          </div>

          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Blockchain</th>
                  <th style={{ textAlign: 'right' }}>Indexed Pools</th>
                  <th style={{ textAlign: 'right' }}>Active Pools</th>
                  <th style={{ textAlign: 'right' }}>Dust Share</th>
                  <th style={{ textAlign: 'right' }}>Median Pool</th>
                  <th style={{ textAlign: 'right' }}>Total Depth</th>
                  <th style={{ textAlign: 'right' }}>24h Volume</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.byChain.map((c) => (
                  <tr key={c.chainId} className={c.chainId === 'bnb' ? 'bl-highlight-row' : ''}>
                    <td>
                      <strong>{c.chainName}</strong>
                      {c.chainId === 'bnb' ? (
                        <span className="bl-default-badge">Hackathon Focus</span>
                      ) : null}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {c.poolCount.toLocaleString('en-US')}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {c.activePoolCount.toLocaleString('en-US')}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {c.dustSharePct}%
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(c.medianPoolLiquidityUsd)}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(c.totalLiquidityUsd, true)}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(c.totalVolume24hUsd, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Verified Official BNB Chain Contracts */}
      <section className="card bl-section" aria-labelledby="bl-bnb-title">
        <div className="bl-section-head">
          <div>
            <h3 id="bl-bnb-title" className="bl-card-title">
              Official BNB Chain Tokenised Stocks (Address-Pinned)
            </h3>
            <p className="bl-card-sub">
              Every row is locked strictly to its verified official contract address so lookalike
              scam tokens can never slip in. Official <strong>bStocks</strong> use an on-chain share
              multiplier for dividends and stock splits — noted clearly for real-money readiness.
            </p>
          </div>
          <span className="bl-verified-chip">
            <CheckCircle2 size={13} />
            <span>{bnbRows.length} verified addresses · Copycats filtered out</span>
          </span>
        </div>

        <div className="cd-table-wrap">
          <table className="cd-table">
            <thead>
              <tr>
                <th>Token & Address</th>
                <th>Issuer & Type</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>vs. Wall St</th>
                <th style={{ textAlign: 'right' }}>Top Pool Depth</th>
                <th style={{ textAlign: 'right' }}>24h Volume</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {bnbRows.map((row) => {
                const spreadText =
                  row.spreadBps === null
                    ? '—'
                    : `${row.spreadBps > 0 ? '+' : ''}${(row.spreadBps / 100).toFixed(2)}%`;
                const thinTop = row.topPoolLiquidityUsd < 10_000;
                return (
                  <tr key={row.id} className={row.id === activeStock?.id ? 'bl-highlight-row' : ''}>
                    <td>
                      <div className="bl-token-cell">
                        <strong>{row.symbol}</strong>
                        <span className="bl-muted">{row.name}</span>
                        <a
                          href={row.bscScanUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="cd-tx-link mono"
                        >
                          {shortAddr(row.address)} <ExternalLink size={10} />
                        </a>
                      </div>
                    </td>
                    <td>
                      <div className="bl-issuer-cell">
                        <span>{row.issuerName}</span>
                        {row.isBep677Multiplier ? (
                          <span className="bl-tag-mult">BEP-677 Multiplier</span>
                        ) : (
                          <span className="bl-tag-std">Standard Token</span>
                        )}
                        {row.excludedAnomalyCount > 0 ? (
                          <span className="bl-tag-clean">
                            {row.excludedAnomalyCount} bad price pool dropped
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      <strong>${row.priceUsd.toFixed(2)}</strong>
                      {row.tradFiPriceUsd ? (
                        <div className="bl-muted">Ref ${row.tradFiPriceUsd.toFixed(2)}</div>
                      ) : null}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {spreadText}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      <strong className={thinTop ? 'cd-warn' : ''}>
                        {fmtUsd(row.topPoolLiquidityUsd, true)}
                      </strong>
                      <div className="bl-muted">
                        {row.topPoolDex} · {row.poolCount} pools
                      </div>
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(row.volume24hUsd, true)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="bl-sim-btn"
                        onClick={() => jumpToSimulator(row.id)}
                      >
                        Simulate 5-Step Leak
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Multi-Step Copy-Trade Leak Simulator */}
      {activeStock && sim ? (
        <section
          ref={simRef}
          className="card bl-section"
          aria-labelledby="bl-sim-title"
        >
          <div className="bl-section-head">
            <div>
              <h3 id="bl-sim-title" className="bl-card-title">
                Multi-Step Copy-Trade Leak Simulator ({activeStock.symbol})
              </h3>
              <p className="bl-card-sub">
                Even if a buyer uses a free private submission route on every single trade, their
                growing balance updates publicly on BscScan after Step 1. Test how copy-traders
                react across Steps 2–5.
              </p>
            </div>
            <button
              type="button"
              className="cta-obsidian"
              onClick={() => onNavigate('confidential')}
            >
              <span>Shield This Plan on Confidential Desk</span>
              <span className="cta-lime-badge">
                <Shield size={13} strokeWidth={2.4} />
              </span>
            </button>
          </div>

          <div className="bl-sim-controls">
            <div className="cd-field">
              <label htmlFor="bl-stock-select">BNB Chain stock</label>
              <select
                id="bl-stock-select"
                value={activeStock.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {bnbRows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.symbol} — {r.issuerName} (top pool {fmtUsd(r.topPoolLiquidityUsd, true)})
                  </option>
                ))}
              </select>
            </div>

            <div className="bl-control-group">
              <span className="bl-control-label">Total buying size</span>
              <div className="cd-preset-row">
                {ORDER_PRESETS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={`cd-preset-btn ${orderSizeUsd === size ? 'active' : ''}`}
                    aria-pressed={orderSizeUsd === size}
                    onClick={() => setOrderSizeUsd(size)}
                  >
                    {fmtUsd(size, true)}
                  </button>
                ))}
              </div>
            </div>

            <div className="cd-field">
              <label htmlFor="bl-reaction-select">Assumed copy-trade reaction after Step 1</label>
              <select
                id="bl-reaction-select"
                value={reactionId}
                onChange={(e) => setReactionId(e.target.value)}
              >
                {COPY_REACTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3-Path Comparison Cards */}
          <div className="bl-compare-grid">
            <div className="bl-compare-card bad">
              <span className="bl-compare-tag">1-Shot Public Swap</span>
              <strong className="bl-compare-num tabular">
                {sim.oneShotPoolTooSmall
                  ? 'Pool too small'
                  : sim.oneShotImpactPct !== null
                    ? `${sim.oneShotImpactPct.toFixed(2)}%`
                    : '—'}
              </strong>
              <span className="bl-compare-sub">
                {sim.oneShotPoolTooSmall ? (
                  <>
                    Order is larger than the entire{' '}
                    <strong>{fmtUsd(activeStock.topPoolLiquidityUsd, true)}</strong> pool
                  </>
                ) : (
                  <>
                    Est. price impact cost:{' '}
                    <strong>
                      {sim.oneShotExtraUsd !== null ? fmtUsd(sim.oneShotExtraUsd) : '—'}
                    </strong>
                  </>
                )}
              </span>
              <p className="bl-compare-desc">
                Pushing {fmtUsd(orderSizeUsd, true)} through one{' '}
                {fmtUsd(activeStock.topPoolLiquidityUsd, true)} {activeStock.topPoolDex} pool breaks
                execution immediately.
              </p>
            </div>

            <div className="bl-compare-card warn">
              <span className="bl-compare-tag">5-Step Public Plan (Private RPC Still Leaks)</span>
              <strong className="bl-compare-num tabular">
                {sim.clipPoolTooSmall
                  ? 'Still too thin'
                  : `${sim.fiveStepPublicPenaltyPct.toFixed(2)}%`}
              </strong>
              <span className="bl-compare-sub">
                {sim.clipPoolTooSmall ? (
                  <>
                    Each <strong>{fmtUsd(sim.clipUsd, true)}</strong> step exceeds one side of the{' '}
                    <strong>{fmtUsd(activeStock.topPoolLiquidityUsd, true)}</strong> pool
                  </>
                ) : (
                  <>
                    Est. total drag: <strong>{fmtUsd(sim.fiveStepPublicExtraUsd)}</strong> (
                    {fmtUsd(sim.copyTradeOnlyLeakUsd)} from copy-trade drift)
                  </>
                )}
              </span>
              <p className="bl-compare-desc">
                Splitting reduces single-swap shock, but Steps 1–4 visibly grow your public balance
                on BscScan and signal Steps 2–5.
              </p>
            </div>

            <div className="bl-compare-card good">
              <span className="bl-compare-tag">StockLedger Confidential Desk</span>
              <strong className="bl-compare-num">Hidden State</strong>
              <span className="bl-compare-sub">
                <strong>0</strong> visible balance changes · <strong>72</strong> identical receipt
                lines per step
              </span>
              <p className="bl-compare-desc">
                Budget, step limit, price drift rule, and buy-or-skip outcomes stay locked on-chain.
                If price moves past your limit, the step silently sends zero.
              </p>
            </div>
          </div>

          {/* Step 1..5 Table */}
          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Step</th>
                  <th style={{ textAlign: 'right' }}>Step Size</th>
                  <th style={{ textAlign: 'right' }}>Public Balance Shown</th>
                  <th style={{ textAlign: 'right' }}>Est. Copy-Trade Drift</th>
                  <th style={{ textAlign: 'right' }}>Public Drag ($)</th>
                  <th>Confidential Desk Signal</th>
                </tr>
              </thead>
              <tbody>
                {sim.steps.map((s) => (
                  <tr key={s.stepNum}>
                    <td>
                      <strong>Step {s.stepNum}</strong>
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(s.clipUsd)}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(s.publicBalanceAfter)}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {s.copyDriftPct === 0 ? 'Tip-off happens' : `+${s.copyDriftPct.toFixed(1)}%`}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right' }}>
                      {fmtUsd(s.stepExtraUsd)}
                    </td>
                    <td>
                      <span className="cd-pill-ok">Locked code · 72 logs</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="bl-footnote">
            Honest note: The copy-trade percentages above are illustrative scenarios (clearly
            selectable by you), while pool sizes and prices are real measured BNB Chain data. On
            the BNB practice network, the Confidential Desk settles against a separate pre-funded
            seller Desk wallet (an over-the-counter rail) — it hides persistent position state, it
            does not pretend to create fake DEX liquidity.
          </p>
        </section>
      ) : null}
    </div>
  );
}
