import { useEffect, useState } from 'react';
import { UPCOMING_VENUES } from '../../shared/registry.ts';
import type { AdapterHealthResponse } from '../../shared/types.ts';
import { fetchAdapterHealth } from '../api/client.ts';

export function MethodologyView() {
  const [health, setHealth] = useState<AdapterHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdapterHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        // Handled via null state
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Live Data Adapters &amp; RPC Status</h2>
            <p className="card-sub">
              v1 queries free public EVM/Solana RPC nodes for on-chain totalSupply and DexScreener
              for live DEX pool liquidity and 24h volume.
            </p>
          </div>
          {health && (
            <span
              className={`pill ${health.overall === 'healthy' ? 'pill-active' : 'pill-thin'}`}
            >
              <span className="pill-dot" />
              {health.overall === 'healthy' ? 'All Adapters Online' : 'Partial / Snapshot Fallback'}
            </span>
          )}
        </div>

        {loading ? (
          <div style={{ fontSize: 13, color: '#6B6E6A' }}>Probing RPC and DEX endpoints...</div>
        ) : !health ? (
          <div style={{ fontSize: 13, color: '#DC2626' }}>
            Could not reach backend health endpoint.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="crate-table">
              <thead>
                <tr>
                  <th>Adapter</th>
                  <th>Type</th>
                  <th>Endpoint</th>
                  <th>Status</th>
                  <th className="num-col">Latency</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {health.adapters.map((a) => (
                  <tr key={a.id} style={{ cursor: 'default' }}>
                    <td>
                      <strong>{a.name}</strong>
                    </td>
                    <td>{a.kind}</td>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {a.endpoint}
                    </td>
                    <td>
                      <span
                        className={`pill ${a.status === 'ok' ? 'pill-active' : 'pill-dormant'}`}
                      >
                        <span className="pill-dot" />
                        {a.status}
                      </span>
                    </td>
                    <td className="num-col">{a.latencyMs !== null ? `${a.latencyMs} ms` : '—'}</td>
                    <td style={{ color: '#6B6E6A' }}>{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="row-analytics" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <section className="card">
          <h2 className="card-title">Investigative Framework (Why Supply Alone Misleads)</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div>
              <strong>1. Issued Supply (Market Cap):</strong> Measures how many tokenised shares
              have been minted on-chain (`totalSupply × price`). High supply on Ethereum or
              Arbitrum often reflects treasury custody rather than active trading.
            </div>
            <div>
              <strong>2. 24h Trading Volume &amp; Turnover:</strong> `Volume / Issued Supply`
              reveals whether holders actually trade the asset. A token with $50M supply and $50K
              daily volume (0.1% turnover) is mostly sitting in wallets.
            </div>
            <div>
              <strong>3. DEX Liquidity &amp; $50k Slippage Proxy:</strong> Even if volume spikes,
              shallow AMM pools cause steep price impact. We estimate slippage for a $50K trade
              against the deepest public pool.
            </div>
            <div>
              <strong>4. Transfer Restrictions (Permissionless vs. KYC-Gated):</strong> Issuers
              like Dinari enforce wallet whitelisting, so zero AMM liquidity does not mean zero
              demand — it means settlement happens on private/OTC rails rather than public DEXs.
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Institutional Pipeline &amp; Known Gaps</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            {UPCOMING_VENUES.map((v) => (
              <div key={v.name} className="diagnostic-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{v.name}</strong>
                  <span className="pill pill-quiet">
                    <span className="pill-dot" />
                    {v.status}
                  </span>
                </div>
                <div style={{ color: '#6B6E6A', marginTop: 4 }}>{v.ledger}</div>
                <div style={{ marginTop: 4 }}>{v.significance}</div>
              </div>
            ))}
            <div style={{ color: '#6B6E6A' }}>
              <strong>Known v1 gaps:</strong> Public RPCs give exact circulating supply without API
              keys, but holder distribution (top-10 wallet concentration) and peer-to-peer transfer
              velocity require indexed archive queries (planned for v2).
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
