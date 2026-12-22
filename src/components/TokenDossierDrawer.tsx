import { Check, Copy, ExternalLink, FileText, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { TokenMetrics } from '../../shared/types.ts';
import {
  formatBps,
  formatNumber,
  formatPct,
  formatUsd,
  regimeMeta,
  shortAddress,
  transferModelLabel,
} from '../utils/format.ts';
import { TokenThumb } from './TokenThumb.tsx';

interface TokenDossierDrawerProps {
  token: TokenMetrics;
  allTokens: TokenMetrics[];
  onClose: () => void;
  onSelectToken: (token: TokenMetrics) => void;
}

export function TokenDossierDrawer({
  token,
  allTokens,
  onClose,
  onSelectToken,
}: TokenDossierDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [briefCopied, setBriefCopied] = useState(false);

  const meta = regimeMeta(token.activityRegime);
  const siblings = allTokens.filter(
    (t) => t.underlyingTicker === token.underlyingTicker && t.id !== token.id,
  );

  const maxPoolLiq = Math.max(1, ...token.pools.map((p) => p.liquidityUsd));
  const slippageVal = token.estSlippage50kPct;
  const slippageFillPct =
    slippageVal === null ? 100 : Math.min(100, Math.max(6, (slippageVal / 25) * 100));
  const slippageColor =
    slippageVal === null || slippageVal >= 10
      ? '#DC2626'
      : slippageVal >= 3
        ? '#D97706'
        : '#16A34A';

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(token.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  async function handleCopyBrief() {
    const lines = [
      `## StockLedger Brief — ${token.symbol} (${token.chainName})`,
      `- **Underlying:** ${token.underlyingTicker} (${token.underlyingName})`,
      `- **Issuer & Model:** ${token.issuerName} · ${transferModelLabel(token.transferModel)}`,
      `- **Issued Supply:** ${formatUsd(token.issuedValueUsd)} (${formatNumber(token.totalSupply, 2)} tokens @ ${formatUsd(token.priceUsd)})`,
      token.tradFiPriceUsd !== null
        ? `- **TradFi Reference Spread:** ${formatBps(token.spreadBps)} (ref ${formatUsd(token.tradFiPriceUsd)})`
        : `- **TradFi Reference Spread:** N/A`,
      `- **24h DEX Volume:** ${formatUsd(token.volume24hUsd)} (${formatPct(token.turnoverRatio, true)} daily turnover)`,
      `- **On-Chain DEX Liquidity:** ${formatUsd(token.liquidityUsd)} (${formatPct(token.liquidityDepthRatio, true)} of supply)`,
      `- **Est. $50K Trade Impact:** ${slippageVal !== null ? formatPct(slippageVal) : 'No public pool'}`,
      `- **Activity Regime:** ${meta.label}`,
      `- **Verdict:** ${token.diagnosticSummary}`,
      `- **Contract:** \`${token.address}\` (${token.explorerUrl})`,
      `- **Provenance:** Supply=${token.supplySource} · Market=${token.marketSource} · Updated ${token.lastUpdated}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setBriefCopied(true);
      setTimeout(() => setBriefCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  }

  return (
    <motion.div
      className="drawer-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <motion.div
        className="drawer-panel"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 360, damping: 36 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TokenThumb logo={token.logo} ticker={token.underlyingTicker} size={42} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{token.symbol}</h2>
                <span className={meta.pillClass}>
                  <span className="pill-dot pill-pulse-dot" />
                  {meta.label}
                </span>
                <span className="pill pill-neutral">{token.chainName}</span>
              </div>
              <div style={{ fontSize: 13, color: '#6B6E6A', marginTop: 4 }}>
                {token.name} · Tracks <strong>{token.underlyingTicker}</strong> ({token.underlyingName})
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className={briefCopied ? 'btn-solid' : 'btn-outline'}
              style={{ height: 34, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
              onClick={handleCopyBrief}
              title="Copy verifiable Markdown investigation brief"
            >
              {briefCopied ? <Check size={13} /> : <FileText size={13} />}
              <span>{briefCopied ? 'Copied!' : 'Copy Brief'}</span>
            </button>
            <button
              type="button"
              className="header-icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={onClose}
              aria-label="Close dossier"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="diagnostic-box">
          <strong>Investigative Readout:</strong> {token.diagnosticSummary}
        </div>

        {token.unitNote && (
          <div
            style={{
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              color: '#92400E',
              borderRadius: 12,
              padding: '10px 14px',
              fontSize: 12.5,
              lineHeight: 1.45,
            }}
          >
            <strong>Why this price may look different:</strong> {token.unitNote}
          </div>
        )}

        <div className="kpi-mini-grid">
          {[
            {
              label: 'Issued Supply',
              val: formatUsd(token.issuedValueUsd),
              sub: `${formatNumber(token.totalSupply, 2)} tokens @ ${formatUsd(token.priceUsd)}`,
            },
            {
              label: '24h DEX Volume',
              val: formatUsd(token.volume24hUsd),
              sub: `${formatPct(token.turnoverRatio, true)} daily turnover · ${token.txns24h.buys + token.txns24h.sells} txns`,
            },
            {
              label: 'On-Chain DEX Liquidity',
              val: formatUsd(token.liquidityUsd),
              sub: `${formatPct(token.liquidityDepthRatio, true)} of issued supply`,
            },
            {
              label: 'Est. $50k Trade Impact',
              val: slippageVal !== null ? formatPct(slippageVal) : 'N/A (No Pool)',
              sub: 'Constant-product proxy on top pool',
            },
            ...(token.tradFiPriceUsd !== null
              ? [
                  {
                    label: 'vs. TradFi Reference',
                    val: formatBps(token.spreadBps),
                    sub: `${token.underlyingTicker} ref ${formatUsd(token.tradFiPriceUsd)}`,
                  },
                ]
              : []),
          ].map((k, idx) => (
            <motion.div
              key={k.label}
              className="kpi-mini"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.08 + idx * 0.045 }}
            >
              <div className="kpi-mini-label">{k.label}</div>
              <div className="kpi-mini-val tabular">{k.val}</div>
              <div style={{ fontSize: 11.5, color: '#6B6E6A' }} className="tabular">
                {k.sub}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="slippage-gauge">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <strong>$50K Exit Liquidity Stress Gauge</strong>
            <span className="tabular" style={{ color: slippageColor, fontWeight: 700 }}>
              {slippageVal !== null
                ? `${formatPct(slippageVal)} est. slippage`
                : 'No public AMM exit'}
            </span>
          </div>
          <div className="slippage-track">
            <motion.div
              className="slippage-bar"
              initial={{ width: 0 }}
              animate={{ width: `${slippageFillPct}%` }}
              transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              style={{ background: slippageColor }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#9A9D98' }}>
            <span>Deep (&lt;2%)</span>
            <span>Moderate (3–9%)</span>
            <span>Thin / Illiquid (10%+)</span>
          </div>
        </div>

        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>
            DEX Venues &amp; Liquidity Pools ({token.pools.length})
          </h3>
          {token.pools.length === 0 ? (
            <div className="diagnostic-box" style={{ color: '#6B6E6A' }}>
              No active public AMM pools found on DexScreener for this deployment.
              {token.transferModel === 'kyc-gated' &&
                ' Transfers are compliance-gated by the issuer.'}
            </div>
          ) : (
            <div className="table-scroll" style={{ border: '1px solid #E8E8E3', borderRadius: 10 }}>
              <table className="crate-table">
                <thead>
                  <tr>
                    <th>DEX / Pair</th>
                    <th className="num-col">Liquidity</th>
                    <th className="num-col">24h Vol</th>
                    <th className="num-col">Buys / Sells</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {token.pools.map((pool) => {
                    const sharePct = Math.max(4, (pool.liquidityUsd / maxPoolLiq) * 100);
                    return (
                      <tr key={`${pool.dexId}-${pool.pairAddress}`} style={{ cursor: 'default' }}>
                        <td>
                          <strong style={{ textTransform: 'capitalize' }}>{pool.dexId}</strong>
                          <div style={{ fontSize: 11.5, color: '#6B6E6A' }}>
                            {token.symbol}/{pool.quoteSymbol}
                          </div>
                        </td>
                        <td className="num-col">
                          <div className="supply-bar-cell">
                            <span>{formatUsd(pool.liquidityUsd)}</span>
                            <div className="mini-bar-track" style={{ width: 34 }}>
                              <motion.div
                                className="mini-bar-fill"
                                initial={{ width: 0 }}
                                animate={{ width: `${sharePct}%` }}
                                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="num-col">{formatUsd(pool.volume24hUsd)}</td>
                        <td className="num-col">
                          {pool.txns24h.buys} / {pool.txns24h.sells}
                        </td>
                        <td className="num-col">
                          <a
                            href={pool.url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#141513', display: 'inline-flex', alignItems: 'center' }}
                            title="View on DexScreener"
                          >
                            <ExternalLink size={14} />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div
          style={{
            border: '1px solid #E8E8E3',
            borderRadius: 12,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            fontSize: 13,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Contract &amp; Verification</strong>
            <span className="pill pill-neutral">
              Supply: {token.supplySource} · Market: {token.marketSource}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono" style={{ fontSize: 12 }}>
              {shortAddress(token.address)}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ height: 30, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={handleCopy}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                className="btn-outline"
                href={token.explorerUrl}
                target="_blank"
                rel="noreferrer"
                style={{
                  height: 30,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <span>Explorer</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
          <div style={{ color: '#6B6E6A', fontSize: 12 }}>
            Issuer: <strong>{token.issuerName}</strong> · Model:{' '}
            <strong>{transferModelLabel(token.transferModel)}</strong>
          </div>
          <div style={{ color: '#6B6E6A', fontSize: 12 }}>{token.notes}</div>
        </div>

        {siblings.length > 0 && (
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>
              Other {token.underlyingTicker} Deployments ({siblings.length})
            </h3>
            <div className="inset-list">
              {siblings.map((sib) => (
                <button
                  key={sib.id}
                  type="button"
                  className="inset-row"
                  style={{ width: '100%', textAlign: 'left' }}
                  onClick={() => onSelectToken(sib)}
                >
                  <span>
                    <strong>{sib.symbol}</strong> · {sib.issuerName} ({sib.chainName})
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 10.5,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: sib.unitModel === 'custom-unit' ? '#FEF3C7' : '#ECECE7',
                        color: sib.unitModel === 'custom-unit' ? '#92400E' : '#4B4E47',
                        fontWeight: 600,
                      }}
                    >
                      {sib.unitModel === 'custom-unit' ? 'Custom unit' : '1:1'}
                    </span>
                  </span>
                  <span className="tabular" style={{ color: '#6B6E6A', fontSize: 12 }}>
                    {formatUsd(sib.priceUsd)} · Supply {formatUsd(sib.issuedValueUsd)} · Vol {formatUsd(sib.volume24hUsd)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
