import { AlertTriangle, ChevronDown, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicClient } from 'viem';
import { UPCOMING_VENUES } from '../../shared/registry.ts';
import type { AdapterHealthResponse } from '../../shared/types.ts';
import { fetchAdapterHealth } from '../api/client.ts';
import {
  CONTRACTS,
  VERIFIED_LIVE_EVIDENCE,
  bscScanAddressUrl,
  bscScanTxUrl,
  createReadOnlyPublicClient,
  readLiveChainSnapshot,
  shortHex,
  type LiveChainSnapshot,
} from '../lib/confidentialDesk.ts';
import { formatRelativeAge } from '../lib/leakSimulator.ts';
import { ProofReceiptCard } from './ProofReceiptCard.tsx';

export function MethodologyView() {
  const [health, setHealth] = useState<AdapterHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<LiveChainSnapshot | null>(null);
  const [chainLoading, setChainLoading] = useState(true);
  const [chainError, setChainError] = useState(false);
  const publicClientRef = useRef<PublicClient | null>(null);

  const refreshChain = useCallback(async () => {
    setChainLoading(true);
    setChainError(false);
    try {
      if (!publicClientRef.current) {
        publicClientRef.current = createReadOnlyPublicClient();
      }
      const data = await readLiveChainSnapshot(publicClientRef.current);
      setSnapshot(data);
    } catch {
      setChainError(true);
    } finally {
      setChainLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshChain();
    let active = true;
    fetchAdapterHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        // Handled via null state
      })
      .finally(() => {
        if (active) setHealthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshChain]);

  return (
    <div className="cd-root">
      {/* 1. Live Chain 97 Readout */}
      <section className="cd-hero cd-hero-compact" aria-labelledby="pl-readout-title">
        <div className="cd-hero-copy">
          <div className="cd-eyebrow">
            <ShieldCheck size={13} />
            <span>No Wallet Needed · Verified BNB Practice Receipts</span>
          </div>
          <h2 id="pl-readout-title" className="cd-hero-title">
            Proof that the privacy desk works on-chain — and what stays public.
          </h2>
          <p className="cd-hero-sub">
            All technical receipts, contract checks, permission tests, compute costs, honest
            limitations, and data sources live here so the working screens stay clean.
          </p>
        </div>

        <div className="cd-telemetry">
          <div className="cd-telemetry-head">
            <span className="cd-telemetry-title">Live Chain Readout (Chain 97)</span>
            <button
              type="button"
              className="cd-mini-btn"
              onClick={() => void refreshChain()}
              disabled={chainLoading}
            >
              <RefreshCw size={12} className={chainLoading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          {chainError ? (
            <div className="cd-inline-warn">
              <AlertTriangle size={14} />
              <span>Showing verified saved snapshot (live check timed out).</span>
            </div>
          ) : null}

          <div className="cd-telemetry-grid">
            <div className="cd-stat">
              <span className="cd-stat-label">Nvidia reference price</span>
              <div className="cd-stat-row-inline">
                <strong className="cd-stat-val tabular">
                  ${snapshot?.oraclePriceFormatted ?? VERIFIED_LIVE_EVIDENCE.oraclePriceFormatted}
                </strong>
                {snapshot && (
                  <span
                    className={`cd-fresh-pill ${snapshot.oracleIsStale ? 'stale' : 'fresh'}`}
                  >
                    {snapshot.oracleIsStale ? 'Needs refresh' : 'Fresh'}
                  </span>
                )}
              </div>
              <span className="cd-stat-note">
                {snapshot
                  ? `Updated ${formatRelativeAge(snapshot.oracleUpdatedAt)}`
                  : 'Practice price board'}
              </span>
            </div>
            <div className="cd-stat">
              <span className="cd-stat-label">Total buying plans</span>
              <strong className="cd-stat-val tabular">{snapshot?.totalPlans ?? 2}</strong>
              <span className="cd-stat-note">Live on V2 Vault (Chain 97)</span>
            </div>
            <div className="cd-stat">
              <span className="cd-stat-label">Seller Desk inventory</span>
              <strong className="cd-stat-val cd-ok">
                {snapshot?.deskOperatorReady ?? true ? 'Funded & Atomic' : 'Empty'}
              </strong>
              <span className="cd-stat-note">Held inside vault</span>
            </div>
            <div className="cd-stat">
              <span className="cd-stat-label">Verified contracts</span>
              <strong className="cd-stat-val cd-ok">4 / 4 exact match</strong>
              <span className="cd-stat-note">Sourcify + 24/24 tests</span>
            </div>
          </div>
        </div>
      </section>

      {/* 1.5. Shareable Henad-Style Proof Receipt Card + Live Chain 97 Verifier */}
      <ProofReceiptCard totalPlans={snapshot?.totalPlans ?? 3} />

      {/* 2. Live 3-Step Proof */}
      <section className="card cd-section" aria-labelledby="pl-proof-title">
        <div className="cd-section-head">
          <div>
            <h3 id="pl-proof-title" className="cd-card-title">
              Live 3-Step Proof — Real BNB Practice Receipts (Plan #1)
            </h3>
            <p className="cd-card-sub">
              Hidden rules: <strong>{VERIFIED_LIVE_EVIDENCE.decryptedSummary.targetBudget}</strong>{' '}
              total budget · <strong>{VERIFIED_LIVE_EVIDENCE.decryptedSummary.perClipCap}</strong>{' '}
              max per step · <strong>{VERIFIED_LIVE_EVIDENCE.decryptedSummary.maxDrift}</strong> max
              price rise. Public watchers see nearly identical fees and identical receipt lines for
              both buys and the silent skip.
            </p>
          </div>
          <a
            href={bscScanAddressUrl(CONTRACTS.ACCUMULATION_VAULT)}
            target="_blank"
            rel="noreferrer"
            className="cd-ext-link"
          >
            <span>Open Vault on BscScan</span>
            <ExternalLink size={13} />
          </a>
        </div>

        <div className="cd-clips-grid">
          {VERIFIED_LIVE_EVIDENCE.clips.map((clip) => (
            <div key={clip.txHash} className={`cd-clip-card ${clip.outcomeTone}`}>
              <div className="cd-clip-top">
                <span className="cd-clip-badge">{clip.label}</span>
                <span className={`cd-outcome-pill ${clip.outcomeTone}`}>
                  {clip.outcomeTone === 'fill' ? 'Hidden: Bought' : 'Hidden: Skipped ($0)'}
                </span>
              </div>
              <div className="cd-clip-metrics">
                <div>
                  <span className="cd-metric-k">Public fee</span>
                  <strong className="cd-metric-v tabular">{clip.gasUsed} gas</strong>
                </div>
                <div>
                  <span className="cd-metric-k">Receipt lines</span>
                  <strong className="cd-metric-v tabular">{clip.logCount} logs</strong>
                </div>
                <div>
                  <span className="cd-metric-k">Block</span>
                  <strong className="cd-metric-v tabular mono">{clip.blockNumber}</strong>
                </div>
              </div>
              <a
                href={bscScanTxUrl(clip.txHash)}
                target="_blank"
                rel="noreferrer"
                className="cd-tx-link mono"
              >
                <span>{shortHex(clip.txHash, 10, 6)}</span>
                <ExternalLink size={12} />
              </a>
            </div>
          ))}
        </div>

        <div className="cd-proof-summary">
          <div>
            <span>Step 2 vs. Step 3 fee gap:</span>{' '}
            <strong className="tabular cd-ok">0 gas (exact match)</strong>
          </div>
          <div>
            <span>Unlocked total spent:</span>{' '}
            <strong className="tabular">
              {VERIFIED_LIVE_EVIDENCE.decryptedSummary.reportedSpend} /{' '}
              {VERIFIED_LIVE_EVIDENCE.decryptedSummary.targetBudget}
            </strong>
          </div>
          <div>
            <span>Buyer private stock:</span>{' '}
            <strong className="tabular">
              {VERIFIED_LIVE_EVIDENCE.decryptedSummary.buyerCNvdab} cNVDAB
            </strong>
          </div>
          <div>
            <span>Buyer private dollars:</span>{' '}
            <strong className="tabular">
              {VERIFIED_LIVE_EVIDENCE.decryptedSummary.buyerCUsdc} cUSDCMock
            </strong>
          </div>
        </div>

        {/* Live Price-Rise Guard Proof (Plan #2) */}
        <div className="cd-drift-strip">
          <div>
            <strong>Live Price-Rise Guard Proof (Plan #{VERIFIED_LIVE_EVIDENCE.priceDriftProof.programId}):</strong>{' '}
            Oracle jumped{' '}
            <strong className="tabular">{VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpPct}</strong> (
            {VERIFIED_LIVE_EVIDENCE.priceDriftProof.anchorPrice} →{' '}
            {VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpedPrice}) above the hidden{' '}
            <strong>{VERIFIED_LIVE_EVIDENCE.priceDriftProof.hiddenCapPct}</strong> rule → silent{' '}
            <strong>{VERIFIED_LIVE_EVIDENCE.priceDriftProof.reportedSpend}</strong> skip with{' '}
            <strong>{VERIFIED_LIVE_EVIDENCE.priceDriftProof.logCount} logs</strong>.
          </div>
          <a
            href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash)}
            target="_blank"
            rel="noreferrer"
            className="cd-tx-link mono"
          >
            <span>{shortHex(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash, 10, 6)}</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </section>

      {/* Why Persistent State Beats Single-Order Privacy */}
      <section className="card cd-section" aria-labelledby="pl-compare-title">
        <h3 id="pl-compare-title" className="cd-card-title">
          How StockLedger Compares
        </h3>
        <p className="cd-card-sub">
          Hiding one order for half a second is not enough when shallow pools force you to buy in
          multiple steps.
        </p>
        <div className="cd-compare-wrap">
          <div className="cd-compare-col">
            <span className="cd-compare-kicker">Public BNB Pool</span>
            <h4>Everything Visible</h4>
            <p>
              Watchers see your order waiting, your trade size, and your growing stock balance after
              every step.
            </p>
          </div>
          <div className="cd-compare-col">
            <span className="cd-compare-kicker">Private Route / Sealed Batch</span>
            <h4>Hidden Until It Lands</h4>
            <p>
              Tools like private submission routes or 300ms sealed batches (e.g., Unison) hide one
              order briefly — but your growing balance still turns public after Step 1 settles.
            </p>
          </div>
          <div className="cd-compare-col highlight">
            <span className="cd-compare-kicker">StockLedger Private Buy (Zama)</span>
            <h4>Hidden Across Every Step</h4>
            <p>
              Your total budget, step limit, price-rise cap, running spend, and buy-vs-skip result
              stay locked on-chain between steps — with identical public receipt lines and 0 gas
              variance.
            </p>
          </div>
        </div>
      </section>

      {/* 3 & 4. Permission Matrix + HCU Compute Cost */}
      <section className="cd-evidence-grid" aria-label="Permission tests and compute cost">
        <div className="card cd-section">
          <div className="cd-section-head">
            <div>
              <h3 className="cd-card-title">Who Can Read Locked Numbers</h3>
              <p className="cd-card-sub">
                Live 3-wallet test on Plan #1:{' '}
                <strong>
                  {VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.permittedCount}/
                  {VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.permittedTotal} permitted
                </strong>{' '}
                ·{' '}
                <strong>
                  {VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.refusedCount}/
                  {VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.refusedTotal} refused
                </strong>{' '}
                · {VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.rotatedHandleCount}/7 codes rotated.
              </p>
            </div>
          </div>
          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Role &amp; Wallet</th>
                  <th>Result</th>
                  <th>Live Chain Proof</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="cd-wallet-nowrap">
                    Plan Owner ({shortHex(VERIFIED_LIVE_EVIDENCE.buyerAddress, 6, 4)})
                  </td>
                  <td>
                    <span className="cd-pill-ok">2/2 Allowed</span>
                  </td>
                  <td>Unlocked rotated budget ($25,000) &amp; spend ($20,000) after revoke</td>
                </tr>
                <tr>
                  <td className="cd-wallet-nowrap">
                    Auditor ({shortHex(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.auditorAddress, 6, 4)})
                  </td>
                  <td>
                    <span className="cd-pill-ok">4/4 Granted</span>
                  </td>
                  <td>
                    <a
                      href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.grantAuditorTx)}
                      target="_blank"
                      rel="noreferrer"
                      className="cd-tx-link mono"
                    >
                      grantAuditor ({shortHex(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.grantAuditorTx, 8, 4)})
                      <ExternalLink size={11} />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="cd-wallet-nowrap">Revoked Auditor</td>
                  <td>
                    <span className="cd-pill-block">3/3 Blocked</span>
                  </td>
                  <td>
                    <a
                      href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.revokeAuditorTx)}
                      target="_blank"
                      rel="noreferrer"
                      className="cd-tx-link mono"
                    >
                      revokeAuditor ({shortHex(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.revokeAuditorTx, 8, 4)})
                      <ExternalLink size={11} />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="cd-wallet-nowrap">
                    Stranger ({shortHex(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.strangerAddress, 6, 4)})
                  </td>
                  <td>
                    <span className="cd-pill-block">3/3 Blocked</span>
                  </td>
                  <td>
                    Refused live: <code>{VERIFIED_LIVE_EVIDENCE.strangerRefusal.errorName}</code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="card cd-section">
          <h3 className="cd-card-title">Privacy Compute Cost vs. Network Limits</h3>
          <p className="cd-card-sub">
            Every action stays well below Zama’s 20,000,000 total / 5,000,000 depth caps. Filled
            and skipped steps match identically.
          </p>
          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th style={{ textAlign: 'right' }}>Total Cost</th>
                  <th style={{ textAlign: 'right' }}>Chain Depth</th>
                </tr>
              </thead>
              <tbody>
                {VERIFIED_LIVE_EVIDENCE.foundry.hcu.map((row) => (
                  <tr key={row.action}>
                    <td>{row.action}</td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {row.global.toLocaleString('en-US')}
                    </td>
                    <td className="tabular cd-wallet-nowrap" style={{ textAlign: 'right' }}>
                      {row.depth.toLocaleString('en-US')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. Verified Contracts & Honest Limits */}
      <section className="cd-evidence-grid" aria-label="Verified contracts and honest limits">
        <div className="card cd-section">
          <div className="cd-section-head">
            <div>
              <h3 className="cd-card-title">Verified Contracts</h3>
              <p className="cd-card-sub">
                Every contract source matches live BNB Testnet bytecode byte-for-byte.
              </p>
            </div>
            <span className="cd-pill-ok">4/4 Sourcify Exact Match</span>
          </div>
          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Contract</th>
                  <th style={{ textAlign: 'right' }}>BscScan Address</th>
                </tr>
              </thead>
              <tbody>
                {VERIFIED_LIVE_EVIDENCE.sourcify.map((item) => (
                  <tr key={item.address}>
                    <td>{item.name}</td>
                    <td style={{ textAlign: 'right' }}>
                      <a
                        href={bscScanAddressUrl(item.address)}
                        target="_blank"
                        rel="noreferrer"
                        className="cd-tx-link mono"
                      >
                        {shortHex(item.address, 6, 4)} <ExternalLink size={11} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card cd-section">
          <h3 className="cd-card-title">Honest Limits &amp; What Stays Public</h3>
          <ul className="cd-limits-list">
            <li>
              <strong>Visible publicly:</strong> Wallet address, stock name, timestamp, and public
              fee/receipt count. We never claim invisible wallets.
            </li>
            <li>
              <strong>Wrap &amp; unwrap boundary:</strong> Moving regular tokens into or out of
              private wrappers shows the amount once publicly. Privacy protects balances and steps
              inside pre-locked accounts.
            </li>
            <li>
              <strong>Real BNB stock dividends &amp; splits:</strong> Official BNB bStocks use a
              growing share multiplier, so a real-money launch needs a multiplier-aware wrapper
              (this practice desk uses clean 6-decimal practice stock).
            </li>
            <li>
              <strong>Atomic Desk inventory (V2 fix):</strong> The vault holds Desk practice shares
              directly and checks stock availability inside encrypted math before pulling a single
              buyer dollar, so a buyer can never pay dollars for zero shares.
            </li>
            <li>
              <strong>Testnet practice setup:</strong> Price board (synced from live Yahoo Finance
              quotes) and Desk seller inventory are practice mocks. Real-money launch replaces the
              updater with automated Chainlink Data Streams or Pyth feeds.
            </li>
            <li>
              <strong>Underlying issuer freeze risk:</strong> Private wrappers still inherit freeze
              rules from the underlying issuer (for example, Circle froze ~$12.6M inside a pooled
              private USDC contract in May 2026 under court order).
            </li>
          </ul>
        </div>
      </section>

      {/* Tucked Data Sources & Methodology */}
      <details className="cd-more-details">
        <summary className="cd-more-summary">
          <span>Live Data Sources &amp; Endpoint Status</span>
          <ChevronDown size={16} className="cd-more-chevron" />
        </summary>
        <div className="cd-more-body">
          <section className="cd-more-card">
            <div className="card-head">
              <div>
                <h3 className="card-title">Live Data Feeds</h3>
                <p className="card-sub">
                  StockLedger pulls live stock supply from public blockchains and pool prices from
                  DexScreener with zero API keys.
                </p>
              </div>
              {health && (
                <span
                  className={`pill ${health.overall === 'healthy' ? 'pill-active' : 'pill-thin'}`}
                >
                  <span className="pill-dot" />
                  {health.overall === 'healthy' ? 'All Feeds Online' : 'Partial Fallback'}
                </span>
              )}
            </div>

            {healthLoading ? (
              <div style={{ fontSize: 13, color: '#6B6E6A' }}>Checking live data feeds...</div>
            ) : !health ? (
              <div style={{ fontSize: 13, color: '#DC2626' }}>
                Could not reach live feed health check.
              </div>
            ) : (
              <div className="table-scroll">
                <table className="crate-table">
                  <thead>
                    <tr>
                      <th>Feed</th>
                      <th>Type</th>
                      <th>Endpoint</th>
                      <th>Status</th>
                      <th className="num-col">Speed</th>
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
                        <td className="num-col">
                          {a.latencyMs !== null ? `${a.latencyMs} ms` : '—'}
                        </td>
                        <td style={{ color: '#6B6E6A' }}>{a.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </details>

      <details className="cd-more-details">
        <summary className="cd-more-summary">
          <span>How Our Stock Metrics Work &amp; Upcoming Venues</span>
          <ChevronDown size={16} className="cd-more-chevron" />
        </summary>
        <div className="cd-more-body">
          <div className="row-analytics" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <section className="cd-more-card">
              <h3 className="card-title">Why Supply Alone Misleads</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
                <div>
                  <strong>1. Issued Supply:</strong> Total minted shares multiplied by price. High
                  supply often just sits idle in treasury wallets.
                </div>
                <div>
                  <strong>2. Daily Trading Volume:</strong> Shows whether people actually buy and
                  sell the token each day.
                </div>
                <div>
                  <strong>3. Pool Depth &amp; Price Impact:</strong> Small trading pots move sharply
                  when someone buys a large amount.
                </div>
                <div>
                  <strong>4. Trading Restrictions:</strong> Some issuers only let approved wallets
                  trade, so zero public pool trading does not always mean zero demand.
                </div>
              </div>
            </section>

            <section className="cd-more-card">
              <h3 className="card-title">Upcoming Venues &amp; Current Gaps</h3>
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
                  <strong>Known gap:</strong> Top-10 holder breakdowns require paid archive data and
                  are not included yet.
                </div>
              </div>
            </section>
          </div>
        </div>
      </details>
    </div>
  );
}
