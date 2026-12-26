import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Shield,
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

const ORDER_PRESETS = [50_000, 100_000, 250_000, 500_000, 1_000_000];
const COPY_REACTIONS = [
  { id: '0', label: '0% (pool size impact only)', perStepPct: 0 },
  { id: '1.5', label: '1.5% price jump per step', perStepPct: 1.5 },
  { id: '3', label: '3.0% price jump per step', perStepPct: 3.0 },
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
  const [selectedId, setSelectedId] = useState<string>(
    snapshot.bnbFlagships.find((r) => r.symbol === 'NVDAB')?.id ??
      snapshot.bnbFlagships[0]?.id ??
      '',
  );
  const [orderSizeUsd, setOrderSizeUsd] = useState<number>(250_000);
  const [reactionId, setReactionId] = useState<string>('1.5');
  const simRef = useRef<HTMLElement | null>(null);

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
      const copyDriftPct = stepNum === 1 ? 0 : reaction.perStepPct * (stepNum - 1);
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
      {/* Compact Hero */}
      <section className="bl-hero bl-hero-compact" aria-labelledby="bl-hero-title">
        <div className="bl-hero-copy">
          <div className="bl-eyebrow">
            <BarChart3 size={13} />
            <span>Real BNB Chain Pool Data · Fake Copycats Filtered Out</span>
          </div>
          <h2 id="bl-hero-title" className="bl-hero-title">
            Check real BNB stock pool sizes before you buy.
          </h2>
          <p className="bl-hero-sub">
            Most stock trading pots on BNB Chain are small. See how much money sits in each official
            pool and test what happens when you try to buy big in public.
          </p>
          <div className="bl-controls-row">
            <button
              type="button"
              className="cta-obsidian bl-lime-cta"
              onClick={() => onNavigate('confidential')}
            >
              <span>Open Private Buy Desk</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="bl-kpi-panel bl-kpi-compact">
          <div className="bl-kpi-tile">
            <span className="bl-kpi-k">Pools checked</span>
            <strong className="bl-kpi-v tabular">
              {snapshot.totalPoolsIndexed.toLocaleString('en-US')}
            </strong>
            <span className="bl-kpi-note">{snapshot.dustSharePct}% tiny or inactive</span>
          </div>
          <div className="bl-kpi-tile">
            <span className="bl-kpi-k">Typical pool size</span>
            <strong className="bl-kpi-v tabular">{fmtUsd(snapshot.medianPoolLiquidityUsd)}</strong>
            <span className="bl-kpi-note">Avg: {fmtUsd(snapshot.avgPoolLiquidityUsd)}</span>
          </div>
        </div>
      </section>

      {/* 1. Official BNB Chain Stocks FIRST */}
      <section className="card bl-section" aria-labelledby="bl-bnb-title">
        <div className="bl-section-head">
          <div>
            <h3 id="bl-bnb-title" className="bl-card-title">
              Official BNB Chain Stocks
            </h3>
            <p className="bl-card-sub">
              Locked strictly to each verified contract address so fake lookalike tokens never show
              up.
            </p>
          </div>
          <span className="bl-verified-chip">
            <CheckCircle2 size={13} />
            <span>{bnbRows.length} verified addresses</span>
          </span>
        </div>

        <div className="cd-table-wrap">
          <table className="cd-table">
            <thead>
              <tr>
                <th>Stock</th>
                <th>Issuer &amp; Type</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>vs. Wall St</th>
                <th style={{ textAlign: 'right' }}>Biggest Pool</th>
                <th style={{ textAlign: 'right' }}>24h Trades</th>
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
                          <span className="bl-tag-mult">Dividend multiplier</span>
                        ) : (
                          <span className="bl-tag-std">Standard token</span>
                        )}
                      </div>
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      <strong>${row.priceUsd.toFixed(2)}</strong>
                      {row.tradFiPriceUsd ? (
                        <div className="bl-muted">Ref ${row.tradFiPriceUsd.toFixed(2)}</div>
                      ) : null}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {spreadText}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      <strong className={thinTop ? 'cd-warn' : ''}>
                        {fmtUsd(row.topPoolLiquidityUsd, true)}
                      </strong>
                      <div className="bl-muted">
                        {row.topPoolDex} · {row.poolCount} pools
                      </div>
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {fmtUsd(row.volume24hUsd, true)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="bl-sim-btn"
                        onClick={() => jumpToSimulator(row.id)}
                      >
                        Test Buy Cost
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. 5-Step Public vs. Private Cost Calculator SECOND */}
      {activeStock && sim ? (
        <section
          ref={simRef}
          className="card bl-section"
          aria-labelledby="bl-sim-title"
        >
          <div className="bl-section-head">
            <div>
              <h3 id="bl-sim-title" className="bl-card-title">
                5-Step Public vs. Private Cost Calculator ({activeStock.symbol})
              </h3>
              <p className="bl-card-sub">
                Compare buying all at once in public, splitting into 5 public buys (where copycats
                spot you after Step 1), or keeping every step locked on Private Buy.
              </p>
            </div>
            <button
              type="button"
              className="cta-obsidian"
              onClick={() => onNavigate('confidential')}
            >
              <span>Try Private Buy</span>
              <span className="cta-lime-badge">
                <Shield size={13} strokeWidth={2.4} />
              </span>
            </button>
          </div>

          <div className="bl-sim-controls">
            <div className="cd-field">
              <label htmlFor="bl-stock-select">BNB stock</label>
              <select
                id="bl-stock-select"
                value={activeStock.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {bnbRows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.symbol} — {r.issuerName} (pool {fmtUsd(r.topPoolLiquidityUsd, true)})
                  </option>
                ))}
              </select>
            </div>

            <div className="bl-control-group">
              <span className="bl-control-label">How much are you buying?</span>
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
              <label htmlFor="bl-reaction-select">If copycats spot Step 1</label>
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

          <div className="bl-compare-grid">
            <div className="bl-compare-card bad">
              <span className="bl-compare-tag">1 Big Public Buy</span>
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
                    Bigger than the entire{' '}
                    <strong>{fmtUsd(activeStock.topPoolLiquidityUsd, true)}</strong> pool
                  </>
                ) : (
                  <>
                    Est. extra cost:{' '}
                    <strong>
                      {sim.oneShotExtraUsd !== null ? fmtUsd(sim.oneShotExtraUsd) : '—'}
                    </strong>
                  </>
                )}
              </span>
            </div>

            <div className="bl-compare-card warn">
              <span className="bl-compare-tag">5 Public Steps (Watchers Still See You)</span>
              <strong className="bl-compare-num tabular">
                {sim.clipPoolTooSmall
                  ? 'Still too thin'
                  : `${sim.fiveStepPublicPenaltyPct.toFixed(2)}%`}
              </strong>
              <span className="bl-compare-sub">
                {sim.clipPoolTooSmall ? (
                  <>
                    Each <strong>{fmtUsd(sim.clipUsd, true)}</strong> slice is still too big for
                    this pool
                  </>
                ) : (
                  <>
                    Est. total cost: <strong>{fmtUsd(sim.fiveStepPublicExtraUsd)}</strong> (
                    {fmtUsd(sim.copyTradeOnlyLeakUsd)} from copycats)
                  </>
                )}
              </span>
            </div>

            <div className="bl-compare-card good">
              <span className="bl-compare-tag">Private Buy Desk</span>
              <strong className="bl-compare-num">Stay Hidden</strong>
              <span className="bl-compare-sub">
                <strong>0</strong> balance updates shown · identical receipt lines every step
              </span>
            </div>
          </div>

          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Step</th>
                  <th style={{ textAlign: 'right' }}>Buy Size</th>
                  <th style={{ textAlign: 'right' }}>Public Balance Shown</th>
                  <th style={{ textAlign: 'right' }}>Copycat Price Jump</th>
                  <th style={{ textAlign: 'right' }}>Public Extra Cost</th>
                  <th>Private Buy</th>
                </tr>
              </thead>
              <tbody>
                {sim.steps.map((s) => (
                  <tr key={s.stepNum}>
                    <td>
                      <strong>Step {s.stepNum}</strong>
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {fmtUsd(s.clipUsd)}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {fmtUsd(s.publicBalanceAfter)}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {s.copyDriftPct === 0 ? 'Tip-off' : `+${s.copyDriftPct.toFixed(1)}%`}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {fmtUsd(s.stepExtraUsd)}
                    </td>
                    <td>
                      <span className="cd-pill-ok">Hidden · 72 logs</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* 3. Tucked Global Pool Breakdown & All Chains Table */}
      <details className="cd-more-details">
        <summary className="cd-more-summary">
          <span>
            More details: Global Pool Size Breakdown ({snapshot.totalPoolsIndexed} pools) &amp;
            Compare All Chains
          </span>
          <ChevronDown size={16} className="cd-more-chevron" />
        </summary>

        <div className="cd-more-body">
          <section className="cd-more-card">
            <div className="bl-section-head">
              <div>
                <h3 className="bl-card-title">Where the Pool Money Actually Sits</h3>
                <p className="bl-card-sub">
                  Saved scan from <strong>{measuredDate}</strong> ({snapshot.tokensScanned} stock
                  tokens checked, broken-price pools excluded).
                </p>
              </div>
              <span className="bl-receipt-chip">
                Active: {snapshot.activePoolsCount.toLocaleString('en-US')} /{' '}
                {snapshot.totalPoolsIndexed.toLocaleString('en-US')}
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
                      <strong>{bucket.poolCount.toLocaleString('en-US')}</strong> ({bucket.sharePct}
                      %)
                    </div>
                    <div className="bl-bucket-liq tabular">
                      {fmtUsd(bucket.liquidityUsd, true)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="cd-more-card">
            <div className="bl-section-head">
              <div>
                <h3 className="bl-card-title">Compare All Chains</h3>
                <p className="bl-card-sub">
                  How BNB Chain pool sizes compare with Solana and Ethereum.
                </p>
              </div>
              <button
                type="button"
                className="cd-secondary-btn"
                onClick={() => onNavigate('overview')}
              >
                Open All Stocks Table
              </button>
            </div>

            <div className="cd-table-wrap">
              <table className="cd-table">
                <thead>
                  <tr>
                    <th>Blockchain</th>
                    <th style={{ textAlign: 'right' }}>Pools</th>
                    <th style={{ textAlign: 'right' }}>Active</th>
                    <th style={{ textAlign: 'right' }}>Tiny / Inactive</th>
                    <th style={{ textAlign: 'right' }}>Typical Pool</th>
                    <th style={{ textAlign: 'right' }}>Total Depth</th>
                    <th style={{ textAlign: 'right' }}>24h Trades</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.byChain.map((c) => (
                    <tr key={c.chainId} className={c.chainId === 'bnb' ? 'bl-highlight-row' : ''}>
                      <td>
                        <strong>{c.chainName}</strong>
                        {c.chainId === 'bnb' ? (
                          <span className="bl-default-badge">Focus</span>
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
        </div>
      </details>
    </div>
  );
}
