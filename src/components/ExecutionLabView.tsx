import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { TokenMetrics, UnderlyingGroup } from '../../shared/types.ts';
import { formatBps, formatPct, formatUsd, transferModelLabel } from '../utils/format.ts';
import { TokenThumb } from './TokenThumb.tsx';

interface ExecutionLabViewProps {
  groups: UnderlyingGroup[];
  onSelectToken: (token: TokenMetrics) => void;
}

const SIZE_PRESETS = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];

function computeImpactPct(tradeUsd: number, topPoolLiquidityUsd: number): number | null {
  if (topPoolLiquidityUsd < 1000) return null;
  // Constant-product x*y=k single-sided depth approximation
  const sideDepth = topPoolLiquidityUsd / 2;
  return (tradeUsd / (sideDepth + tradeUsd)) * 100;
}

function computeHhi(values: number[]): number {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  return Math.round(
    values.reduce((acc, v) => {
      const sharePct = (v / total) * 100;
      return acc + sharePct * sharePct;
    }, 0),
  );
}

export function ExecutionLabView({ groups, onSelectToken }: ExecutionLabViewProps) {
  const multiIssuerFirst = useMemo(
    () =>
      [...groups].sort((a, b) => {
        if (b.deployments.length !== a.deployments.length) {
          return b.deployments.length - a.deployments.length;
        }
        return b.totalLiquidityUsd - a.totalLiquidityUsd;
      }),
    [groups],
  );

  const [selectedTicker, setSelectedTicker] = useState<string>(
    multiIssuerFirst.find((g) => g.underlyingTicker === 'MSFT')?.underlyingTicker ??
      multiIssuerFirst[0]?.underlyingTicker ??
      'NVDA',
  );
  const [tradeSizeUsd, setTradeSizeUsd] = useState<number>(50_000);

  const activeGroup =
    multiIssuerFirst.find((g) => g.underlyingTicker === selectedTicker) ?? multiIssuerFirst[0];

  const simulations = useMemo(() => {
    if (!activeGroup) return [];
    return activeGroup.deployments
      .map((token) => {
        const topPool = token.pools[0];
        const topPoolLiq = topPool ? topPool.liquidityUsd : token.liquidityUsd;
        const impactPct = computeImpactPct(tradeSizeUsd, topPoolLiq);
        const impactCostUsd = impactPct !== null ? (impactPct / 100) * tradeSizeUsd : null;
        const effectivePrice =
          impactPct !== null && token.priceUsd > 0
            ? token.priceUsd * (1 + impactPct / 100)
            : null;
        const totalFrictionBps =
          effectivePrice !== null && token.tradFiPriceUsd && token.tradFiPriceUsd > 0
            ? ((effectivePrice - token.tradFiPriceUsd) / token.tradFiPriceUsd) * 10000
            : token.spreadBps !== null && impactPct !== null
              ? token.spreadBps + impactPct * 100
              : null;

        return {
          token,
          topPoolDex: topPool?.dexId ?? null,
          topPoolLiq,
          impactPct,
          impactCostUsd,
          effectivePrice,
          totalFrictionBps,
        };
      })
      .sort((a, b) => {
        if (a.impactPct === null && b.impactPct === null) return b.token.issuedValueUsd - a.token.issuedValueUsd;
        if (a.impactPct === null) return 1;
        if (b.impactPct === null) return -1;
        return a.impactPct - b.impactPct;
      });
  }, [activeGroup, tradeSizeUsd]);

  const bestId = simulations.find((s) => s.impactPct !== null)?.token.id ?? null;

  const supplyHhi = activeGroup
    ? computeHhi(activeGroup.deployments.map((d) => d.issuedValueUsd))
    : 0;
  const liqHhi = activeGroup
    ? computeHhi(activeGroup.deployments.map((d) => d.liquidityUsd))
    : 0;

  const tradFiRef =
    activeGroup?.deployments.find((d) => d.tradFiPriceUsd !== null)?.tradFiPriceUsd ?? null;

  const hasMixedUnits = activeGroup
    ? new Set(activeGroup.deployments.map((d) => d.unitModel ?? '1:1-share')).size > 1
    : false;

  if (!activeGroup) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Control Panel */}
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Cross-Venue Execution &amp; Slippage Lab</h2>
            <p className="card-sub">
              Simulate buying an exact USD size across every on-chain deployment of the same stock
              — combining live pool depth, AMM price impact, and TradFi reference spread.
            </p>
          </div>
          {tradFiRef !== null && (
            <span className="pill pill-lime-dark tabular" style={{ padding: '5px 11px' }}>
              {activeGroup.underlyingTicker} TradFi ref: {formatUsd(tradFiRef)}
            </span>
          )}
        </div>

        {/* Stock selector pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {multiIssuerFirst.slice(0, 10).map((g) => {
            const active = g.underlyingTicker === activeGroup.underlyingTicker;
            return (
              <button
                key={g.underlyingTicker}
                type="button"
                className={`filter-tab ${active ? 'active' : ''}`}
                onClick={() => setSelectedTicker(g.underlyingTicker)}
              >
                {active && (
                  <motion.span
                    layoutId="exec-ticker-pill"
                    className="filter-active-bg"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                <span>{g.underlyingTicker}</span>
                <span className="filter-count tabular">{g.deployments.length}</span>
              </button>
            );
          })}

          <select
            value={activeGroup.underlyingTicker}
            onChange={(e) => setSelectedTicker(e.target.value)}
            aria-label="Select any underlying stock"
            style={{
              height: 32,
              padding: '0 10px',
              borderRadius: 9,
              border: '1px solid #E8E8E3',
              background: '#FFFFFF',
              fontSize: 12.5,
              color: '#141513',
              marginLeft: 'auto',
            }}
          >
            {multiIssuerFirst.map((g) => (
              <option key={g.underlyingTicker} value={g.underlyingTicker}>
                {g.underlyingTicker} — {g.underlyingName} ({g.deployments.length})
              </option>
            ))}
          </select>
        </div>

        {/* Trade Size Slider & Presets */}
        <div
          style={{
            background: '#F6F6F3',
            border: '1px solid #ECECE7',
            borderRadius: 12,
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Simulated Trade Size</span>
            <span className="tabular" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {formatUsd(tradeSizeUsd)}
            </span>
          </div>

          <input
            type="range"
            min={5_000}
            max={1_000_000}
            step={5_000}
            value={tradeSizeUsd}
            onChange={(e) => setTradeSizeUsd(Number(e.target.value))}
            aria-label="Trade size in USD"
            style={{ width: '100%', accentColor: '#121311', cursor: 'pointer' }}
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={tradeSizeUsd === preset ? 'btn-solid' : 'btn-outline'}
                style={{ height: 28, fontSize: 11.5, padding: '0 10px' }}
                onClick={() => setTradeSizeUsd(preset)}
              >
                {formatUsd(preset)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Fragmentation Summary Row */}
      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="kpi-card hero-dark">
          <span className="kpi-title">Best Execution Venue</span>
          <div className="kpi-value-row tabular">
            <span className="kpi-number" style={{ fontSize: 24 }}>
              {simulations[0]?.impactPct !== null
                ? `${simulations[0].token.symbol} (${simulations[0].token.chainName})`
                : 'No Public Pool'}
            </span>
          </div>
          <span className="kpi-sub-text">
            {simulations[0]?.impactPct !== null
              ? `${formatPct(simulations[0].impactPct)} est. slippage on ${formatUsd(tradeSizeUsd)}`
              : 'All deployments are KYC-gated or illiquid'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-title">Supply Concentration (HHI)</span>
          <div className="kpi-value-row tabular">
            <span className="kpi-number" style={{ fontSize: 24 }}>{supplyHhi.toLocaleString()}</span>
            <span className="kpi-unit">/ 10,000</span>
          </div>
          <span className="kpi-sub-text">
            {supplyHhi > 5000
              ? 'Highly concentrated on one issuer/chain'
              : supplyHhi > 2500
                ? 'Moderately fragmented supply'
                : 'Fragmented across multiple venues'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-title">DEX Liquidity HHI</span>
          <div className="kpi-value-row tabular">
            <span className="kpi-number" style={{ fontSize: 24 }}>{liqHhi.toLocaleString()}</span>
            <span className="kpi-unit">/ 10,000</span>
          </div>
          <span className="kpi-sub-text">
            {activeGroup.deployments.length} deployments sharing{' '}
            {formatUsd(activeGroup.totalLiquidityUsd)} pool depth
          </span>
        </div>
      </div>

      {/* Execution Comparison Table */}
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">
              {activeGroup.underlyingTicker} Venues Ranked by Execution Quality
            </h2>
            <p className="card-sub">
              Click any row to open its full contract dossier &amp; DEX pools.
            </p>
          </div>
        </div>

        {hasMixedUnits && (
          <div
            style={{
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              color: '#92400E',
              borderRadius: 10,
              padding: '8px 12px',
              fontSize: 12,
              marginBottom: 12,
            }}
          >
            Different issuers here use different share unit sizes (e.g., 1:1 share tokens vs custom PreStocks units) — compare estimated slippage and pool depth, not raw per-token price.
          </div>
        )}

        <div className="table-scroll">
          <table className="crate-table">
            <thead>
              <tr>
                <th>Deployment &amp; Venue</th>
                <th className="num-col">Spot Price</th>
                <th className="num-col">vs. TradFi</th>
                <th className="num-col">Top Pool Depth</th>
                <th className="num-col">Est. Impact ({formatUsd(tradeSizeUsd)})</th>
                <th className="num-col">Total Friction</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {simulations.map((sim) => {
                const isBest = sim.token.id === bestId;
                const impactColor =
                  sim.impactPct === null
                    ? '#DC2626'
                    : sim.impactPct >= 10
                      ? '#DC2626'
                      : sim.impactPct >= 2.5
                        ? '#D97706'
                        : '#16A34A';

                const spreadPillClass =
                  sim.token.spreadBps === null
                    ? 'pill pill-neutral'
                    : Math.abs(sim.token.spreadBps) >= 100
                      ? 'pill pill-dormant'
                      : Math.abs(sim.token.spreadBps) >= 40
                        ? 'pill pill-thin'
                        : 'pill pill-active';

                return (
                  <tr key={sim.token.id} onClick={() => onSelectToken(sim.token)}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <TokenThumb logo={sim.token.logo} ticker={sim.token.underlyingTicker} />
                        <div>
                          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span>{sim.token.symbol}</span>
                            {sim.token.unitModel === 'custom-unit' && (
                              <span
                                style={{
                                  background: '#FEF3C7',
                                  color: '#92400E',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: 999,
                                }}
                              >
                                Custom unit
                              </span>
                            )}
                            {isBest && (
                              <span
                                style={{
                                  background: '#D5F654',
                                  color: '#121311',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: 999,
                                }}
                              >
                                Best venue
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#6B6E6A' }}>
                            {sim.token.chainName} · {sim.topPoolDex ? sim.topPoolDex : transferModelLabel(sim.token.transferModel)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="num-col">{formatUsd(sim.token.priceUsd)}</td>
                    <td className="num-col">
                      <span className={spreadPillClass}>{formatBps(sim.token.spreadBps)}</span>
                    </td>
                    <td className="num-col">{formatUsd(sim.topPoolLiq)}</td>
                    <td className="num-col" style={{ color: impactColor, fontWeight: 600 }}>
                      {sim.impactPct !== null ? (
                        <div>
                          <div>{formatPct(sim.impactPct)}</div>
                          <div style={{ fontSize: 11, color: '#9A9D98' }}>
                            ~{formatUsd(sim.impactCostUsd ?? 0)} cost
                          </div>
                        </div>
                      ) : (
                        'No public pool'
                      )}
                    </td>
                    <td className="num-col">{formatBps(sim.totalFrictionBps)}</td>
                    <td>
                      {sim.impactPct === null ? (
                        <span className="pill pill-dormant">OTC / KYC only</span>
                      ) : sim.impactPct < 2 ? (
                        <span className="pill pill-active">Executable</span>
                      ) : sim.impactPct < 8 ? (
                        <span className="pill pill-thin">Split order</span>
                      ) : (
                        <span className="pill pill-dormant">High slippage</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
