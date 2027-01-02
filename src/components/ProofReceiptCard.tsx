import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import type { PublicClient } from 'viem';
import {
  CONTRACTS,
  VERIFIED_LIVE_EVIDENCE,
  bscScanAddressUrl,
  bscScanTxUrl,
  createReadOnlyPublicClient,
  inspectPlanLiveOnChain,
  shortHex,
  verifyProofReceiptsLive,
  type LivePlanCiphertextView,
  type LiveReceiptVerification,
} from '../lib/confidentialDesk.ts';

type ReceiptTab = 'plan1' | 'plan2' | 'acl';
type ViewMode = 'blind' | 'revealed';

interface ProofReceiptCardProps {
  totalPlans?: number;
}

function drawProofCardPng(
  tab: ReceiptTab,
  viewMode: ViewMode,
  liveCheck: LiveReceiptVerification | null,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, 1200, 675);
  grad.addColorStop(0, '#12120F');
  grad.addColorStop(0.55, '#080807');
  grad.addColorStop(1, '#10100D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 675);

  const glow = ctx.createRadialGradient(980, 140, 20, 980, 140, 420);
  glow.addColorStop(0, 'rgba(245, 206, 27, 0.20)');
  glow.addColorStop(1, 'rgba(245, 206, 27, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 675);

  ctx.fillStyle = '#F5CE1B';
  ctx.fillRect(0, 0, 1200, 6);

  ctx.fillStyle = '#F5CE1B';
  ctx.fillRect(64, 52, 34, 34);
  ctx.fillStyle = '#080807';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('S', 74, 76);

  ctx.fillStyle = '#F6F5F0';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('StockLedger Confidential', 112, 77);

  const badgeText = liveCheck
    ? `LIVE VERIFIED · BLOCK ${liveCheck.latestBlock}`
    : viewMode === 'blind'
      ? 'PUBLIC CHAIN VIEW · BLIND'
      : 'BENCHMARK KEY DISCLOSED';
  ctx.font = 'bold 13px monospace';
  const bw = ctx.measureText(badgeText).width + 32;
  ctx.fillStyle = 'rgba(245, 206, 27, 0.14)';
  ctx.strokeStyle = 'rgba(245, 206, 27, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(1136 - bw, 48, bw, 36, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F5CE1B';
  ctx.fillText(badgeText, 1136 - bw + 16, 71);

  ctx.fillStyle = '#F6F5F0';
  ctx.beginPath();
  ctx.roundRect(64, 124, 1072, 432, 18);
  ctx.fill();

  const isBlind = viewMode === 'blind';
  const titles: Record<ReceiptTab, string> = {
    plan1: isBlind
      ? 'Public Chain View · Plan #1 (Amounts & Outcomes Hidden)'
      : 'Test Key Disclosed · Plan #1 (Buy vs. Silent $0 Skip)',
    plan2: isBlind
      ? 'Public Chain View · Plan #2 (Price Guard Outcome Hidden)'
      : 'Test Key Disclosed · Plan #2 (+3.00% vs. 2.00% Cap)',
    acl: '3-Wallet Access Control & Handle Rotation Proof',
  };
  const headlines: Record<ReceiptTab, string> = {
    plan1: `${liveCheck ? liveCheck.step2VsStep3GasDiff : '0'} gas diff · 74 logs each`,
    plan2: isBlind ? 'PUBLIC CHAIN SEES: HIDDEN' : '$0 spent silently · 74 logs',
    acl: '6/6 allowed · 6/6 blocked · 7/7 rotated',
  };
  const rows: Record<ReceiptTab, Array<[string, string]>> = {
    plan1: isBlind
      ? [
          ['Step 1 · Amount & Result: HIDDEN', `${liveCheck?.receipts[0]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[0].gasUsed} gas · ${liveCheck?.receipts[0]?.logCount ?? 74} logs`],
          ['Step 2 · Amount & Result: HIDDEN', `${liveCheck?.receipts[1]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[1].gasUsed} gas · ${liveCheck?.receipts[1]?.logCount ?? 74} logs`],
          ['Step 3 · Amount & Result: HIDDEN', `${liveCheck?.receipts[2]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[2].gasUsed} gas · ${liveCheck?.receipts[2]?.logCount ?? 74} logs`],
          ['Vault V2 (Sourcify exact_match)', shortHex(CONTRACTS.ACCUMULATION_VAULT, 14, 10)],
        ]
      : [
          ['Step 1 · Bought $10,000 (test key)', `${VERIFIED_LIVE_EVIDENCE.clips[0].gasUsed} gas · 74 logs · ${shortHex(VERIFIED_LIVE_EVIDENCE.clips[0].txHash, 10, 6)}`],
          ['Step 2 · Bought $10,000 (test key)', `${liveCheck?.receipts[1]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[1].gasUsed} gas · 74 logs · ${shortHex(VERIFIED_LIVE_EVIDENCE.clips[1].txHash, 10, 6)}`],
          ['Step 3 · Quiet $0 skip (over $25K)', `${liveCheck?.receipts[2]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[2].gasUsed} gas · 74 logs · ${shortHex(VERIFIED_LIVE_EVIDENCE.clips[2].txHash, 10, 6)}`],
          ['Vault V2 (Sourcify exact_match)', shortHex(CONTRACTS.ACCUMULATION_VAULT, 14, 10)],
        ],
    plan2: isBlind
      ? [
          ['Public Oracle Reference Price', `${VERIFIED_LIVE_EVIDENCE.priceDriftProof.anchorPrice} → ${VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpedPrice}`],
          ['Hidden Max Price Rise Rule', 'ENCRYPTED (HIDDEN)'],
          ['Actual Spend & Outcome', 'ENCRYPTED (HIDDEN)'],
          ['Public Receipt', `${liveCheck?.receipts[3]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.priceDriftProof.gasUsed} gas · ${liveCheck?.receipts[3]?.logCount ?? 74} logs`],
        ]
      : [
          ['Oracle Price Jump', `${VERIFIED_LIVE_EVIDENCE.priceDriftProof.anchorPrice} → ${VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpedPrice} (${VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpPct})`],
          ['Hidden Max Price Rise (test key)', VERIFIED_LIVE_EVIDENCE.priceDriftProof.hiddenCapPct],
          ['Actual Spend & Logs', `${VERIFIED_LIVE_EVIDENCE.priceDriftProof.reportedSpend} · ${liveCheck?.receipts[3]?.logCount ?? 74} logs`],
          ['BscScan Receipt', shortHex(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash, 14, 10)],
        ],
    acl: [
      ['Owner (after revoke & rotation)', '2/2 Allowed (owner key only)'],
      ['Approved Auditor (timed pass)', `4/4 Allowed · ${shortHex(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.grantAuditorTx, 10, 6)}`],
      ['Revoked Auditor (7/7 rotated)', `3/3 Blocked · ${shortHex(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.revokeAuditorTx, 10, 6)}`],
      ['Unauthorized Stranger', `3/3 Blocked (${VERIFIED_LIVE_EVIDENCE.strangerRefusal.errorName})`],
    ],
  };

  ctx.fillStyle = '#595851';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('ZERO-LEAK BLIND VERIFICATION · BNB SMART CHAIN TESTNET (97)', 104, 174);

  ctx.fillStyle = '#0F0F0D';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(titles[tab], 104, 218);

  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(15, 15, 13, 0.2)';
  ctx.beginPath();
  ctx.moveTo(104, 244);
  ctx.lineTo(1096, 244);
  ctx.stroke();
  ctx.setLineDash([]);

  rows[tab].forEach(([k, v], i) => {
    const y = 290 + i * 44;
    ctx.fillStyle = '#595851';
    ctx.font = '600 17px sans-serif';
    ctx.fillText(k, 104, y);
    ctx.fillStyle = v.includes('HIDDEN') ? '#1D4ED8' : '#0F0F0D';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(v, 1096 - ctx.measureText(v).width, y);
  });

  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(104, 466);
  ctx.lineTo(1096, 466);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#595851';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(isBlind ? 'WHAT WATCHERS ACTUALLY SEE' : 'VOLUNTARILY DISCLOSED BENCHMARK', 104, 514);

  ctx.fillStyle = '#166534';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(headlines[tab], 1096 - ctx.measureText(headlines[tab]).width, 518);

  ctx.fillStyle = 'rgba(246, 245, 240, 0.65)';
  ctx.font = '15px monospace';
  ctx.fillText('stockledger-tracker.vercel.app  ·  4/4 Sourcify Exact Match  ·  24/24 Foundry Tests', 64, 616);
  ctx.fillStyle = '#F5CE1B';
  const fRight = 'Zama FHE Track';
  ctx.fillText(fRight, 1136 - ctx.measureText(fRight).width, 616);

  return canvas.toDataURL('image/png');
}

export function ProofReceiptCard({ totalPlans = 3 }: ProofReceiptCardProps) {
  const [tab, setTab] = useState<ReceiptTab>('plan1');
  const [viewMode, setViewMode] = useState<ViewMode>('blind');
  const [verifying, setVerifying] = useState(false);
  const [liveCheck, setLiveCheck] = useState<LiveReceiptVerification | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [inspectId, setInspectId] = useState('1');
  const [inspecting, setInspecting] = useState(false);
  const [inspected, setInspected] = useState<LivePlanCiphertextView | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const clientRef = useRef<PublicClient | null>(null);

  const getClient = useCallback(() => {
    if (!clientRef.current) clientRef.current = createReadOnlyPublicClient();
    return clientRef.current;
  }, []);

  const handleVerifyLive = async () => {
    setVerifying(true);
    setVerifyError(null);
    try {
      const result = await verifyProofReceiptsLive(getClient());
      setLiveCheck(result);
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : 'Could not reach BNB Testnet RPC. Try again in a moment.',
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleInspect = async () => {
    setInspecting(true);
    setInspectError(null);
    try {
      const res = await inspectPlanLiveOnChain(getClient(), inspectId);
      setInspected(res);
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Could not load plan handles.');
      setInspected(null);
    } finally {
      setInspecting(false);
    }
  };

  const handleDownloadPng = () => {
    const dataUrl = drawProofCardPng(tab, viewMode, liveCheck);
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `stockledger-blind-proof-${tab}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1800);
  };

  const handleCopySummary = async () => {
    const lines = [
      `StockLedger Confidential — Zero-Leak Blind Verification Card (Chain 97)`,
      liveCheck
        ? `Live RPC verified at block #${liveCheck.latestBlock} (${liveCheck.latencyMs}ms): ${liveCheck.step2VsStep3GasDiff} gas diff`
        : `Vault V2 (Sourcify exact_match): ${bscScanAddressUrl(CONTRACTS.ACCUMULATION_VAULT)}`,
      `Public chain view: dollar amounts, budgets, and buy-vs-skip outcomes stay HIDDEN on-chain.`,
      `- Plan #1 Step 2 (Hidden on-chain): ${VERIFIED_LIVE_EVIDENCE.clips[1].gasUsed} gas, 74 logs — ${bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.clips[1].txHash)}`,
      `- Plan #1 Step 3 (Hidden on-chain): ${VERIFIED_LIVE_EVIDENCE.clips[2].gasUsed} gas, 74 logs — ${bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.clips[2].txHash)}`,
      `- Plan #2 (Price guard tx): ${VERIFIED_LIVE_EVIDENCE.priceDriftProof.gasUsed} gas, 74 logs — ${bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash)}`,
      `- 3-Wallet ACL: 6/6 allowed, 6/6 refused, 7/7 handles rotated`,
      `Live app: https://stockledger-tracker.vercel.app`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const planIds = Array.from({ length: Math.min(Math.max(totalPlans, 2), 6) }, (_, i) =>
    String(i + 1),
  );
  const isBlind = viewMode === 'blind';

  return (
    <section className="pr-shell" aria-labelledby="pr-title">
      <div className="pr-receipt-card">
        <div className="pr-header">
          <div>
            <span className="pr-kicker mono">
              StockLedger Confidential · Zero-Leak Blind Verification Card
            </span>
            <h3 id="pr-title" className="pr-title">
              Real users never publish receipts — verify the blind footprint live.
            </h3>
          </div>
          <span className={`pr-stamp mono ${liveCheck?.allMatched ? 'live' : ''}`}>
            {liveCheck?.allMatched
              ? `LIVE VERIFIED · #${liveCheck.latestBlock}`
              : isBlind
                ? 'ZERO LEAK · BLIND'
                : 'TEST KEY REVEALED'}
          </span>
        </div>

        {/* Privacy-First Perspective Toggle */}
        <div className="pr-mode-row" role="group" aria-label="Choose chain perspective">
          <button
            type="button"
            className={`pr-mode-btn ${isBlind ? 'active' : ''}`}
            aria-pressed={isBlind}
            onClick={() => setViewMode('blind')}
          >
            <Lock size={13} />
            <span>Public Chain View (Blind)</span>
          </button>
          <button
            type="button"
            className={`pr-mode-btn ${!isBlind ? 'active revealed' : ''}`}
            aria-pressed={!isBlind}
            onClick={() => setViewMode('revealed')}
          >
            {isBlind ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>Reveal Owner&apos;s Test Key (Benchmark Plan #1)</span>
          </button>
        </div>

        <div className={`pr-perspective-note ${isBlind ? 'blind' : 'revealed'}`} role="note">
          {isBlind ? (
            <span>
              <strong>What bots &amp; BscScan actually see:</strong> identical gas (
              <strong>0 diff</strong>), identical <strong>74 logs</strong>, and{' '}
              <strong>zero visible dollar amounts</strong>. Nothing leaks which steps bought shares
              or stopped.
            </span>
          ) : (
            <span>
              <strong>Voluntarily disclosed test wallet:</strong> Real buyers keep their keys
              private and never publish receipts. Plan #1 is our own test wallet unlocked here only
              so judges can prove buying and skipping leave identical public footprints.
            </span>
          )}
        </div>

        <div className="pr-tabs" role="tablist" aria-label="Verification tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'plan1'}
            className={`pr-tab ${tab === 'plan1' ? 'active' : ''}`}
            onClick={() => setTab('plan1')}
          >
            Plan #1 · 0 Gas Diff
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'plan2'}
            className={`pr-tab ${tab === 'plan2' ? 'active' : ''}`}
            onClick={() => setTab('plan2')}
          >
            Plan #2 · Price Guard
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'acl'}
            className={`pr-tab ${tab === 'acl' ? 'active' : ''}`}
            onClick={() => setTab('acl')}
          >
            3-Wallet ACL
          </button>
        </div>

        {tab === 'plan1' && (
          <div className="pr-rows">
            <div className="pr-row">
              <span>
                Step 1 ·{' '}
                {isBlind ? (
                  <span className="pr-hidden-chip">Amount &amp; Result: HIDDEN</span>
                ) : (
                  'Bought $10,000 (test key)'
                )}
              </span>
              <span className="mono tabular">
                {liveCheck?.receipts[0]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[0].gasUsed} gas ·{' '}
                {liveCheck?.receipts[0]?.logCount ?? 74} logs ·{' '}
                <a
                  href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.clips[0].txHash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {shortHex(VERIFIED_LIVE_EVIDENCE.clips[0].txHash, 8, 5)} <ExternalLink size={11} />
                </a>
              </span>
            </div>
            <div className="pr-row">
              <span>
                Step 2 ·{' '}
                {isBlind ? (
                  <span className="pr-hidden-chip">Amount &amp; Result: HIDDEN</span>
                ) : (
                  'Bought $10,000 (test key)'
                )}
              </span>
              <span className="mono tabular">
                {liveCheck?.receipts[1]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[1].gasUsed} gas ·{' '}
                {liveCheck?.receipts[1]?.logCount ?? 74} logs ·{' '}
                <a
                  href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.clips[1].txHash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {shortHex(VERIFIED_LIVE_EVIDENCE.clips[1].txHash, 8, 5)} <ExternalLink size={11} />
                </a>
              </span>
            </div>
            <div className="pr-row">
              <span>
                Step 3 ·{' '}
                {isBlind ? (
                  <span className="pr-hidden-chip">Amount &amp; Result: HIDDEN</span>
                ) : (
                  'Over $25K cap (quiet $0 skip)'
                )}
              </span>
              <span className="mono tabular">
                {liveCheck?.receipts[2]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.clips[2].gasUsed} gas ·{' '}
                {liveCheck?.receipts[2]?.logCount ?? 74} logs ·{' '}
                <a
                  href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.clips[2].txHash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {shortHex(VERIFIED_LIVE_EVIDENCE.clips[2].txHash, 8, 5)} <ExternalLink size={11} />
                </a>
              </span>
            </div>
            <div className="pr-highlight">
              <span className="pr-h-k">
                {isBlind
                  ? 'Can watchers tell which steps bought vs. stopped?'
                  : 'Step 2 (buy) vs. Step 3 (quiet skip)'}
              </span>
              <strong className="pr-h-v tabular">
                {isBlind ? 'No — ' : ''}
                {liveCheck ? `${liveCheck.step2VsStep3GasDiff} gas diff` : '0 gas diff'} ·{' '}
                {liveCheck?.allLogCountsEqual === false ? 'Mismatch' : '74 logs each'}
              </strong>
            </div>
          </div>
        )}

        {tab === 'plan2' && (
          <div className="pr-rows">
            <div className="pr-row">
              <span>Public Oracle Price</span>
              <span className="mono tabular">
                {VERIFIED_LIVE_EVIDENCE.priceDriftProof.anchorPrice} →{' '}
                {VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpedPrice} (
                {VERIFIED_LIVE_EVIDENCE.priceDriftProof.bumpPct})
              </span>
            </div>
            <div className="pr-row">
              <span>Hidden Max Price Rise Rule</span>
              <span className="mono tabular">
                {isBlind ? (
                  <span className="pr-hidden-chip">ENCRYPTED (HIDDEN)</span>
                ) : (
                  VERIFIED_LIVE_EVIDENCE.priceDriftProof.hiddenCapPct
                )}
              </span>
            </div>
            <div className="pr-row">
              <span>Public Receipt</span>
              <span className="mono tabular">
                {liveCheck?.receipts[3]?.gasUsed ?? VERIFIED_LIVE_EVIDENCE.priceDriftProof.gasUsed}{' '}
                gas · {liveCheck?.receipts[3]?.logCount ?? 74} logs ·{' '}
                <a
                  href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {shortHex(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash, 8, 5)}{' '}
                  <ExternalLink size={11} />
                </a>
              </span>
            </div>
            <div className="pr-highlight">
              <span className="pr-h-k">{isBlind ? 'Public Chain Sees' : 'Test Key Outcome'}</span>
              <strong className="pr-h-v tabular">
                {isBlind ? 'HIDDEN · 74 logs' : '$0 spent · Quiet skip'}
              </strong>
            </div>
          </div>
        )}

        {tab === 'acl' && (
          <div className="pr-rows">
            <div className="pr-row">
              <span>Plan Owner (after revoke)</span>
              <span className="mono">
                {isBlind ? '2/2 Allowed (owner key only)' : '2/2 Allowed ($25K budget · $20K spent)'}
              </span>
            </div>
            <div className="pr-row">
              <span>Approved Auditor (during timed pass)</span>
              <span className="mono">
                4/4 Allowed ·{' '}
                <a
                  href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.grantAuditorTx)}
                  target="_blank"
                  rel="noreferrer"
                >
                  grantAuditor <ExternalLink size={11} />
                </a>
              </span>
            </div>
            <div className="pr-row">
              <span>Revoked Auditor + Stranger</span>
              <span className="mono">
                6/6 Refused ({VERIFIED_LIVE_EVIDENCE.strangerRefusal.errorName}) ·{' '}
                <a
                  href={bscScanTxUrl(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.revokeAuditorTx)}
                  target="_blank"
                  rel="noreferrer"
                >
                  revokeAuditor <ExternalLink size={11} />
                </a>
              </span>
            </div>
            <div className="pr-highlight">
              <span className="pr-h-k">Revocation Protection</span>
              <strong className="pr-h-v tabular">7 / 7 handles rotated</strong>
            </div>
          </div>
        )}

        <div className="pr-actions">
          <button
            type="button"
            className="cta-obsidian"
            onClick={() => void handleVerifyLive()}
            disabled={verifying}
          >
            <span>
              {verifying ? 'Verifying on Chain 97…' : 'Verify Live on Chain 97'}
            </span>
            <span className="cta-lime-badge">
              {verifying ? (
                <RefreshCw size={13} className="spin" />
              ) : (
                <ShieldCheck size={13} strokeWidth={2.4} />
              )}
            </span>
          </button>

          <button type="button" className="cd-secondary-btn pr-btn-icon" onClick={handleDownloadPng}>
            {downloaded ? <Check size={14} /> : <Download size={14} />}
            <span>{downloaded ? 'Saved PNG!' : 'Download Blind Card (PNG)'}</span>
          </button>

          <button
            type="button"
            className="cd-secondary-btn pr-btn-icon"
            onClick={() => void handleCopySummary()}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied!' : 'Copy Judge Summary'}</span>
          </button>
        </div>

        {liveCheck && (
          <div className="pr-live-bar ok" role="status">
            <CheckCircle2 size={15} />
            <span>
              Verified directly from BNB Testnet RPC at block{' '}
              <strong className="mono">#{liveCheck.latestBlock}</strong> in{' '}
              <strong>{liveCheck.latencyMs} ms</strong> — Step 2 vs. Step 3 gas diff:{' '}
              <strong>{liveCheck.step2VsStep3GasDiff}</strong>, all 4 txs succeeded with{' '}
              <strong>{liveCheck.receipts[0]?.logCount} logs</strong> each.
            </span>
          </div>
        )}

        {verifyError && (
          <div className="pr-live-bar err" role="alert">
            <AlertTriangle size={15} />
            <span>{verifyError}</span>
          </div>
        )}

        <div className="pr-perforation" aria-hidden="true" />
      </div>

      {/* Live On-Chain Ciphertext Inspector */}
      <div className="card pr-inspector">
        <div className="pr-insp-head">
          <div>
            <h4 className="cd-card-title">Live Ciphertext Inspector (Read-Only)</h4>
            <p className="cd-card-sub">
              Read any live plan straight from Chain 97 to confirm public watchers only see
              scrambled 32-byte codes, never budgets or share counts.
            </p>
          </div>
          <div className="pr-insp-controls">
            <select
              aria-label="Choose live plan ID"
              value={inspectId}
              onChange={(e) => setInspectId(e.target.value)}
            >
              {planIds.map((id) => (
                <option key={id} value={id}>
                  Plan #{id}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="cd-secondary-btn pr-btn-icon"
              onClick={() => void handleInspect()}
              disabled={inspecting}
            >
              {inspecting ? <RefreshCw size={13} className="spin" /> : <Eye size={13} />}
              <span>{inspecting ? 'Reading…' : 'Inspect Live Handles'}</span>
            </button>
          </div>
        </div>

        {inspectError && (
          <div className="pr-live-bar err" role="alert">
            <AlertTriangle size={15} />
            <span>{inspectError}</span>
          </div>
        )}

        {inspected && (
          <div className="pr-insp-body">
            <div className="pr-insp-meta">
              <span>
                Owner:{' '}
                <a
                  href={bscScanAddressUrl(inspected.owner)}
                  target="_blank"
                  rel="noreferrer"
                  className="mono"
                >
                  {shortHex(inspected.owner, 6, 4)}
                </a>
              </span>
              <span>
                Anchor Price: <strong className="tabular">${inspected.anchorPriceFormatted}</strong>
              </span>
              <span>
                Steps Run: <strong className="tabular">{inspected.clipSeq}</strong>
              </span>
              <span>
                Status: <strong>{inspected.active ? 'Open' : 'Closed'}</strong>
              </span>
            </div>
            <div className="pr-handle-grid">
              {inspected.handles.map((h) => (
                <div key={h.key} className="pr-handle-cell">
                  <span className="pr-hlabel">{h.label}</span>
                  <code className="mono">{shortHex(h.handle, 12, 8)}</code>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
