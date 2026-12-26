import type { ChainBreakdown, IssuerBreakdown } from '../../shared/types.ts';
import { formatPct, formatUsd, transferModelLabel } from '../utils/format.ts';

interface DistributionPanelProps {
  mode: 'chain' | 'issuer';
  byChain: ChainBreakdown[];
  byIssuer: IssuerBreakdown[];
  onSwitchMode: (mode: 'issuer' | 'chain') => void;
}

export function DistributionPanel({
  mode,
  byChain,
  byIssuer,
  onSwitchMode,
}: DistributionPanelProps) {
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">
            {mode === 'chain'
              ? 'Supply vs. Real Trading by Blockchain'
              : 'Supply vs. Real Trading by Issuer'}
          </h2>
          <p className="card-sub">
            Compare where stocks were created against where people actually buy and sell them.
          </p>
        </div>
        <div className="dist-mode-toggle" role="tablist" aria-label="Breakdown view">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'issuer'}
            className={`dist-mode-btn ${mode === 'issuer' ? 'active' : ''}`}
            onClick={() => onSwitchMode('issuer')}
          >
            By Issuer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'chain'}
            className={`dist-mode-btn ${mode === 'chain' ? 'active' : ''}`}
            onClick={() => onSwitchMode('chain')}
          >
            By Blockchain
          </button>
        </div>
      </div>

      <div className="dist-list">
        {mode === 'chain'
          ? byChain.map((item) => (
              <div key={item.chainId} className="dist-row">
                <div className="dist-row-head">
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{item.chainName}</span>
                  <span className="tabular" style={{ fontSize: 12, color: '#6B6E6A' }}>
                    {item.tokenCount} {item.tokenCount === 1 ? 'token' : 'tokens'} · Supply{' '}
                    {formatUsd(item.issuedValueUsd)} · Liq {formatUsd(item.liquidityUsd)}
                  </span>
                </div>
                <div className="bar-line">
                  <span>Supply</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill-supply"
                      style={{ width: `${Math.max(2, item.supplySharePct)}%` }}
                    />
                  </div>
                  <span className="tabular num-col">{formatPct(item.supplySharePct)}</span>
                </div>
                <div className="bar-line">
                  <span>Volume</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill-volume"
                      style={{
                        width: `${item.volumeSharePct > 0 ? Math.max(2, item.volumeSharePct) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="tabular num-col">{formatPct(item.volumeSharePct)}</span>
                </div>
              </div>
            ))
          : byIssuer.map((item) => (
              <div key={item.issuerId} className="dist-row">
                <div className="dist-row-head">
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                    {item.issuerName}{' '}
                    <span className="pill pill-neutral" style={{ marginLeft: 6 }}>
                      {transferModelLabel(item.transferModel)}
                    </span>
                  </span>
                  <span className="tabular" style={{ fontSize: 12, color: '#6B6E6A' }}>
                    {item.tokenCount} tokens · {formatUsd(item.issuedValueUsd)} issued · Liq{' '}
                    {formatUsd(item.liquidityUsd)}
                  </span>
                </div>
                <div className="bar-line">
                  <span>Supply</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill-supply"
                      style={{ width: `${Math.max(2, item.supplySharePct)}%` }}
                    />
                  </div>
                  <span className="tabular num-col">{formatPct(item.supplySharePct)}</span>
                </div>
                <div className="bar-line">
                  <span>Volume</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill-volume"
                      style={{
                        width: `${item.volumeSharePct > 0 ? Math.max(2, item.volumeSharePct) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="tabular num-col">{formatPct(item.volumeSharePct)}</span>
                </div>
              </div>
            ))}
      </div>
    </div>
  );
}
