import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Shield,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  POOL_CONCENTRATION_SNAPSHOT,
  type BnbFlagshipRow,
} from '../data/poolConcentrationSnapshot.ts';
import {
  COPY_REACTIONS,
  ORDER_PRESETS,
  simulateFiveStepBuy,
} from '../lib/leakSimulator.ts';
import type { OverviewResponse } from '../../shared/types.ts';
import type { NavSection } from './Sidebar.tsx';
import { TokenThumb } from './TokenThumb.tsx';

interface BnbMarketLeakLabViewProps {
  overview: OverviewResponse | null;
  onNavigate: (section: NavSection, handoffStock?: string) => void;
}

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

  const bnbRows: Array<BnbFlagshipRow & { logo?: string }> = useMemo(() => {
    if (!overview) return snapshot.bnbFlagships;
    const liveMap = new Map(
      overview.tokens
        .filter((t) => t.chainId === 'bnb')
        .map((t) => [t.address.toLowerCase(), t]),
    );
    return snapshot.bnbFlagships.map((row) => {
      const live = liveMap.get(row.address.toLowerCase());
      if (!live) return row;
      const top = live.pools[0];
      return {
        ...row,
        logo: live.logo,
        totalSupply: live.totalSupply > 0 ? live.totalSupply : row.totalSupply,
        priceUsd: live.priceUsd > 0 ? live.priceUsd : row.priceUsd,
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
    return simulateFiveStepBuy(
      orderSizeUsd,
      activeStock.topPoolLiquidityUsd,
      reaction.perStepPct,
      5,
    );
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
              className="cd-secondary-btn"
              onClick={() => onNavigate('confidential', activeStock?.symbol)}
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
              Click any stock row to test its 5-step buying cost below. Fake lookalike tokens are
              blocked by exact contract address.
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
                <th>Company</th>
                <th>Issuer</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>vs. Wall St</th>
                <th style={{ textAlign: 'right' }}>Biggest Pool</th>
                <th style={{ textAlign: 'right' }}>24h Trades</th>
                <th style={{ width: 28 }} aria-label="Select" />
              </tr>
            </thead>
            <tbody>
              {bnbRows.map((row) => {
                const spreadText =
                  row.spreadBps === null
                    ? '—'
                    : `${row.spreadBps > 0 ? '+' : ''}${(row.spreadBps / 100).toFixed(2)}%`;
                const thinTop = row.topPoolLiquidityUsd < 10_000;
                const displayName = row.name
                  .replace(/\s+(bStock|Ondo Tokenized Stock|Tokenized Stock|Tokenized ETF)$/i, '')
                  .trim();
                const isSelected = row.id === activeStock?.id;
                return (
                  <tr
                    key={row.id}
                    className={`bl-row-clickable ${isSelected ? 'bl-highlight-row' : ''}`}
                    tabIndex={0}
                    role="button"
                    aria-label={`Test buying cost for ${displayName} (${row.symbol})`}
                    onClick={() => jumpToSimulator(row.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        jumpToSimulator(row.id);
                      }
                    }}
                  >
                    <td>
                      <div className="bl-company-cell">
                        <TokenThumb logo={row.logo} ticker={row.symbol} size={34} />
                        <div className="bl-token-cell">
                          <div className="bl-name-line">
                            <strong>{displayName}</strong>
                            <span className="bl-ticker-muted mono">{row.symbol}</span>
                          </div>
                          <a
                            href={row.bscScanUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="cd-tx-link mono bl-addr-quiet"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {shortAddr(row.address)} <ExternalLink size={9} />
                          </a>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="bl-issuer-cell">
                        <span>{row.issuerName}</span>
                        {row.isBep677Multiplier ? (
                          <span className="bl-muted">Dividend multiplier</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      <strong>${row.priceUsd.toFixed(2)}</strong>
                      {row.tradFiPriceUsd ? (
                        <div className="bl-muted">Wall St ${row.tradFiPriceUsd.toFixed(2)}</div>
                      ) : null}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {spreadText}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      <div className="bl-pool-cell">
                        <strong className={thinTop ? 'cd-warn' : ''}>
                          {fmtUsd(row.topPoolLiquidityUsd, true)}
                        </strong>
                        {thinTop && <span className="bl-thin-pill">Thin pool</span>}
                      </div>
                      <div className="bl-muted">
                        {row.topPoolDex} · {row.poolCount} pools
                      </div>
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {fmtUsd(row.volume24hUsd, true)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <ChevronRight size={16} className="bl-row-chevron" aria-hidden="true" />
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
              onClick={() => onNavigate('confidential', activeStock.symbol)}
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
                      <span className="cd-pill-ok">Hidden · 74 logs</span>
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
