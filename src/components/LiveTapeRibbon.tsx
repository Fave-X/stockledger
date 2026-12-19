import type { TokenMetrics } from '../../shared/types.ts';
import { formatPct, formatUsd, regimeMeta } from '../utils/format.ts';

interface LiveTapeRibbonProps {
  tokens: TokenMetrics[];
  onSelectToken: (token: TokenMetrics) => void;
}

export function LiveTapeRibbon({ tokens, onSelectToken }: LiveTapeRibbonProps) {
  // Show the top 25 most actively traded deployments so the marquee stays crisp and fast
  const ordered = [...tokens]
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 25);
  const items = [...ordered, ...ordered];

  return (
    <div className="live-tape-bar" aria-label="Live tokenised stock activity tape">
      <div className="live-tape-label">
        <span className="live-dot" style={{ background: '#D5F654' }} />
        <span>Live tape</span>
      </div>

      <div className="live-tape-viewport">
        <div className="live-tape-track">
          {items.map((token, idx) => {
            const meta = regimeMeta(token.activityRegime);
            const turnoverClass =
              token.turnoverRatio >= 0.03
                ? 'hot'
                : token.turnoverRatio >= 0.002
                  ? 'quiet'
                  : 'cold';

            return (
              <button
                key={`${token.id}-${idx}`}
                type="button"
                className="tape-item"
                onClick={() => onSelectToken(token)}
                title={`Inspect ${token.symbol} (${token.underlyingName}) on ${token.chainName}`}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: meta.color,
                    flexShrink: 0,
                  }}
                />
                <span className="tape-symbol">{token.symbol}</span>
                <span className="tape-chain">{token.chainName}</span>
                <span className="tape-price tabular">{formatUsd(token.priceUsd)}</span>
                <span className={`tape-turnover tabular ${turnoverClass}`}>
                  {token.volume24hUsd > 0
                    ? `${formatPct(token.turnoverRatio, true)} turn`
                    : 'KYC-gated'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
