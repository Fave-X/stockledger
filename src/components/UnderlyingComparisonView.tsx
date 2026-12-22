import type { TokenMetrics, UnderlyingGroup } from '../../shared/types.ts';
import { formatNumber, formatPct, formatUsd, regimeMeta } from '../utils/format.ts';

interface UnderlyingComparisonViewProps {
  groups: UnderlyingGroup[];
  onSelectToken: (token: TokenMetrics) => void;
}

export function UnderlyingComparisonView({
  groups,
  onSelectToken,
}: UnderlyingComparisonViewProps) {
  return (
    <section className="underlying-grid" aria-label="Comparison by underlying stock">
      {groups.map((group) => {
        const hasMixedUnits =
          new Set(group.deployments.map((d) => d.unitModel ?? '1:1-share')).size > 1;
        return (
        <div key={group.underlyingTicker} className="underlying-card">
          <div className="underlying-head">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 16 }}>{group.underlyingTicker}</strong>
                <span style={{ color: '#6B6E6A', fontSize: 13 }}>{group.underlyingName}</span>
                <span className="pill pill-neutral">{group.assetClass}</span>
              </div>
              <div style={{ fontSize: 12, color: '#6B6E6A', marginTop: 2 }}>
                {group.deployments.length}{' '}
                {group.deployments.length === 1 ? 'on-chain deployment' : 'on-chain deployments'}
              </div>
            </div>

            <div className="underlying-totals tabular">
              <div>
                <div style={{ fontSize: 11, color: '#6B6E6A' }}>Combined Supply</div>
                <strong>{formatUsd(group.totalIssuedValueUsd)}</strong>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#6B6E6A' }}>Combined 24h Vol</div>
                <strong>{formatUsd(group.totalVolume24hUsd)}</strong>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#6B6E6A' }}>Combined Liquidity</div>
                <strong>{formatUsd(group.totalLiquidityUsd)}</strong>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#6B6E6A' }}>Blended Turnover</div>
                <strong>{formatPct(group.turnoverRatio, true)}</strong>
              </div>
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
                marginBottom: 10,
              }}
            >
              Different issuers here use different share unit sizes (e.g., 1:1 share tokens vs custom PreStocks units) — compare trading volume and pool depth, not raw per-token price.
            </div>
          )}

          <div className="table-scroll">
            <table className="crate-table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Issuer</th>
                  <th>Chain</th>
                  <th className="num-col">Price</th>
                  <th className="num-col">Issued Value</th>
                  <th className="num-col">Supply Share</th>
                  <th className="num-col">24h Volume</th>
                  <th className="num-col">DEX Liquidity</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {group.deployments.map((token) => {
                  const share =
                    group.totalIssuedValueUsd > 0
                      ? (token.issuedValueUsd / group.totalIssuedValueUsd) * 100
                      : 0;
                  const meta = regimeMeta(token.activityRegime);
                  return (
                    <tr key={token.id} onClick={() => onSelectToken(token)}>
                      <td>
                        <strong>{token.symbol}</strong>
                      </td>
                      <td>{token.issuerName}</td>
                      <td>{token.chainName}</td>
                      <td className="num-col">
                        <div>{formatUsd(token.priceUsd)}</div>
                        {token.unitModel === 'custom-unit' && (
                          <div style={{ fontSize: 10.5, color: '#B45309', fontWeight: 500 }}>
                            Custom unit
                          </div>
                        )}
                      </td>
                      <td className="num-col">
                        {formatUsd(token.issuedValueUsd)}{' '}
                        <span style={{ fontSize: 11.5, color: '#9A9D98' }}>
                          ({formatNumber(token.totalSupply, 0)})
                        </span>
                      </td>
                      <td className="num-col">{formatPct(share)}</td>
                      <td className="num-col">{formatUsd(token.volume24hUsd)}</td>
                      <td className="num-col">{formatUsd(token.liquidityUsd)}</td>
                      <td>
                        <span className={meta.pillClass}>
                          <span className="pill-dot" />
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        );
      })}
    </section>
  );
}
