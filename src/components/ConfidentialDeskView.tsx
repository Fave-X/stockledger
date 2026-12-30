import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Info,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  ShieldAlert,
  Unlock,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Address, EIP1193Provider, PublicClient, WalletClient } from 'viem';
import type { ZamaSDK } from '@zama-fhe/sdk';
import {
  BNB_FAUCET_URL,
  VERIFIED_LIVE_EVIDENCE,
  bscScanTxUrl,
  connectBscTestnetWallet,
  createBrowserZamaSdk,
  createReadOnlyPublicClient,
  createWalletClientForAccount,
  disconnectBscTestnetWallet,
  findUserPlans,
  grantAuditorPass,
  launchEncryptedPlan,
  readLiveChainSnapshot,
  readWalletSetupState,
  revokeAuditorPass,
  runEncryptedClip,
  runOneClickPracticeSetup,
  shortHex,
  testLiveAclCheck,
  unlockPrivateState,
  type AclProbeResult,
  type AuditorSharedPlan,
  type LiveChainSnapshot,
  type SessionClipReceipt,
  type UnlockedPrivateState,
  type WalletSetupState,
} from '../lib/confidentialDesk.ts';
import { formatRelativeAge } from '../lib/leakSimulator.ts';
import { LiquidMetalText } from './LiquidMetal.tsx';
import type { NavSection } from './Sidebar.tsx';

interface ConfidentialDeskViewProps {
  onNavigate: (section: NavSection) => void;
  motionEnabled?: boolean;
  handoffStock?: string | null;
  onDismissHandoff?: () => void;
}

const STEP_PRESETS = ['5000', '10000', '20000'];

function formatTimeLeft(expiresAtSec: number): string {
  const diffSec = Math.max(0, expiresAtSec - Math.floor(Date.now() / 1000));
  if (diffSec < 60) return 'less than 1 min';
  const totalMin = Math.floor(diffSec / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function ConfidentialDeskView({
  onNavigate,
  motionEnabled = true,
  handoffStock = null,
  onDismissHandoff,
}: ConfidentialDeskViewProps) {
  const [chainLoading, setChainLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<LiveChainSnapshot | null>(null);

  // Connected wallet state
  const publicClientRef = useRef<PublicClient | null>(null);
  const sdkRef = useRef<ZamaSDK | null>(null);
  const ethereumRef = useRef<EIP1193Provider | null>(null);
  const [walletClient, setWalletClient] = useState<WalletClient | null>(null);
  const [account, setAccount] = useState<Address | null>(null);
  const [walletState, setWalletState] = useState<WalletSetupState | null>(null);

  // Status & errors
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Plan creation form
  const [targetUsd, setTargetUsd] = useState('25000');
  const [perClipCapUsd, setPerClipCapUsd] = useState('15000');
  const [maxDeviationPct, setMaxDeviationPct] = useState('2.00');

  // Buying step form
  const [activePlanId, setActivePlanId] = useState('');
  const [ownedPlanIds, setOwnedPlanIds] = useState<string[]>([]);
  const [ownedPlanAuditors, setOwnedPlanAuditors] = useState<
    Record<string, { auditor: Address; expiresAt: number }>
  >({});
  const [auditorPlans, setAuditorPlans] = useState<AuditorSharedPlan[]>([]);
  const [viewedPlanId, setViewedPlanId] = useState('');
  const [clipUsd, setClipUsd] = useState('10000');
  const [sessionClips, setSessionClips] = useState<SessionClipReceipt[]>([]);

  // Decrypted state & ACL test
  const [unlocked, setUnlocked] = useState<UnlockedPrivateState | null>(null);
  const [aclProbe, setAclProbe] = useState<AclProbeResult | null>(null);

  // Auditor form
  const [auditorAddr, setAuditorAddr] = useState('');
  const [auditorDuration, setAuditorDuration] = useState('3600');
  const [auditorTxHash, setAuditorTxHash] = useState<string | null>(null);
  const [auditorFeedback, setAuditorFeedback] = useState<{
    tone: 'info' | 'error';
    text: string;
  } | null>(null);
  const [sessionPlanCreated, setSessionPlanCreated] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDetailsElement | null>(null);

  const getPublicClient = useCallback(() => {
    if (!publicClientRef.current) {
      publicClientRef.current = createReadOnlyPublicClient();
    }
    return publicClientRef.current;
  }, []);

  const refreshChain = useCallback(async () => {
    setChainLoading(true);
    try {
      const data = await readLiveChainSnapshot(getPublicClient());
      setSnapshot(data);
    } catch {
      // Quietly fall back to verified saved readout
    } finally {
      setChainLoading(false);
    }
  }, [getPublicClient]);

  useEffect(() => {
    void refreshChain();
  }, [refreshChain]);

  useEffect(() => {
    return () => {
      sdkRef.current?.terminate();
      sdkRef.current = null;
    };
  }, []);

  const refreshWalletState = useCallback(
    async (addr: Address) => {
      const client = getPublicClient();
      const [next, plans] = await Promise.all([
        readWalletSetupState(client, addr),
        findUserPlans(client, addr),
      ]);
      setWalletState(next);
      setOwnedPlanIds(plans.ownedPlanIds);
      setOwnedPlanAuditors(plans.ownedPlanAuditors);
      setAuditorPlans(plans.auditorPlans);
      setActivePlanId((prev) =>
        prev && plans.ownedPlanIds.includes(prev) ? prev : (plans.latestOwnedPlanId ?? ''),
      );
      setViewedPlanId((prev) => {
        if (
          prev &&
          (plans.ownedPlanIds.includes(prev) ||
            plans.auditorPlans.some((p) => p.programId === prev))
        ) {
          return prev;
        }
        return plans.latestOwnedPlanId ?? plans.latestAuditorPlanId ?? '';
      });
    },
    [getPublicClient],
  );

  const ensureSdk = useCallback((): ZamaSDK => {
    if (!sdkRef.current) {
      throw new Error('Connect your BNB practice wallet first.');
    }
    return sdkRef.current;
  }, []);

  const handleConnect = async () => {
    setBusyAction('connect');
    setActionError(null);
    setStatusMessage('Opening wallet and switching to BNB practice network…');
    try {
      const { account: connectedAccount, walletClient: wc, ethereum } =
        await connectBscTestnetWallet();
      sdkRef.current?.terminate();
      const sdk = createBrowserZamaSdk(
        getPublicClient(),
        wc,
        ethereum as EIP1193Provider,
      );
      sdkRef.current = sdk;
      ethereumRef.current = ethereum as EIP1193Provider;
      setWalletClient(wc);
      setAccount(connectedAccount);
      setUnlocked(null);
      setAclProbe(null);
      setAuditorFeedback(null);
      await refreshWalletState(connectedAccount);
      setStatusMessage(`Connected ${shortHex(connectedAccount)} on BNB practice network.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Wallet connection failed.');
      setStatusMessage(null);
    } finally {
      setBusyAction(null);
    }
  };

  useEffect(() => {
    const provider = ethereumRef.current as
      | (EIP1193Provider & {
          on?: (event: string, listener: (...args: unknown[]) => void) => void;
          removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
        })
      | null;
    if (!account || !provider?.on) return;

    const onAccountsChanged = (accountsRaw: unknown) => {
      const accounts = Array.isArray(accountsRaw) ? (accountsRaw as string[]) : [];
      const nextAddr = accounts[0] as Address | undefined;
      if (!nextAddr) {
        sdkRef.current?.terminate();
        sdkRef.current = null;
        setWalletClient(null);
        setAccount(null);
        setWalletState(null);
        setOwnedPlanIds([]);
        setOwnedPlanAuditors({});
        setAuditorPlans([]);
        setActivePlanId('');
        setViewedPlanId('');
        setSessionPlanCreated(false);
        setSessionClips([]);
        setUnlocked(null);
        setAclProbe(null);
        setAuditorTxHash(null);
        setAuditorFeedback(null);
        setActionError(null);
        setStatusMessage('Wallet disconnected.');
        return;
      }
      if (nextAddr.toLowerCase() === account.toLowerCase()) return;

      const nextWc = createWalletClientForAccount(provider, nextAddr);
      sdkRef.current?.terminate();
      sdkRef.current = createBrowserZamaSdk(getPublicClient(), nextWc, provider);
      setWalletClient(nextWc);
      setAccount(nextAddr);
      setSessionPlanCreated(false);
      setSessionClips([]);
      setUnlocked(null);
      setAclProbe(null);
      setAuditorTxHash(null);
      setAuditorFeedback(null);
      setActionError(null);
      void refreshWalletState(nextAddr);
      setStatusMessage(`Switched to ${shortHex(nextAddr)} on BNB practice network.`);
    };

    provider.on('accountsChanged', onAccountsChanged);
    return () => {
      provider.removeListener?.('accountsChanged', onAccountsChanged);
    };
  }, [account, getPublicClient, refreshWalletState]);

  const handleDisconnect = async () => {
    setBusyAction('disconnect');
    try {
      sdkRef.current?.terminate();
      sdkRef.current = null;
      await disconnectBscTestnetWallet(ethereumRef.current);
      ethereumRef.current = null;
      setWalletClient(null);
      setAccount(null);
      setWalletState(null);
      setOwnedPlanIds([]);
      setOwnedPlanAuditors({});
      setAuditorPlans([]);
      setActivePlanId('');
      setViewedPlanId('');
      setSessionPlanCreated(false);
      setSessionClips([]);
      setUnlocked(null);
      setAclProbe(null);
      setAuditorTxHash(null);
      setAuditorFeedback(null);
      setActionError(null);
      setStatusMessage(
        'Wallet disconnected. Switch accounts in your wallet app, then click Connect Wallet.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleOneClickSetup = async () => {
    if (!account || !walletClient) return;
    setBusyAction('setup');
    setActionError(null);
    try {
      const nextState = await runOneClickPracticeSetup(
        getPublicClient(),
        walletClient,
        account,
        setStatusMessage,
      );
      setWalletState(nextState);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Practice setup failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreatePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!account || !walletClient) return;
    const t = Number(targetUsd);
    const c = Number(perClipCapUsd);
    const d = Number(maxDeviationPct);
    if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(c) || c <= 0) {
      setActionError('Enter positive dollar amounts for both total budget and max per buy.');
      return;
    }
    if (!Number.isFinite(d) || d < 0 || d > 50) {
      setActionError('Enter a price rise limit between 0% and 50%.');
      return;
    }

    setBusyAction('createPlan');
    setActionError(null);
    try {
      const res = await launchEncryptedPlan(
        ensureSdk(),
        getPublicClient(),
        walletClient,
        account,
        { targetUsd, perClipCapUsd, maxDeviationPct },
        setStatusMessage,
      );
      setActivePlanId(res.programId);
      setViewedPlanId(res.programId);
      setOwnedPlanIds((prev) =>
        prev.includes(res.programId) ? prev : [res.programId, ...prev],
      );
      setSessionPlanCreated(true);
      setUnlocked(null);
      await Promise.all([refreshChain(), refreshWalletState(account)]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not start hidden plan.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunClip = async (e: FormEvent) => {
    e.preventDefault();
    if (!account || !walletClient) return;
    const amt = Number(clipUsd);
    if (!Number.isFinite(amt) || amt <= 0) {
      setActionError('Enter a positive dollar amount to buy.');
      return;
    }
    setBusyAction('runClip');
    setActionError(null);
    try {
      const receipt = await runEncryptedClip(
        ensureSdk(),
        getPublicClient(),
        walletClient,
        account,
        activePlanId,
        clipUsd,
        setStatusMessage,
      );
      setSessionClips((prev) => [receipt, ...prev]);
      await Promise.all([refreshChain(), refreshWalletState(account)]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Buying step failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnlock = async () => {
    if (!account) return;
    setBusyAction('unlock');
    setActionError(null);
    try {
      const res = await unlockPrivateState(
        ensureSdk(),
        getPublicClient(),
        account,
        viewedPlanId || activePlanId,
        setStatusMessage,
      );
      setUnlocked(res);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not unlock private numbers.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGrantAuditor = async (e: FormEvent) => {
    e.preventDefault();
    if (!account || !walletClient) return;
    const cleaned = auditorAddr.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(cleaned)) {
      const msg = 'Enter a valid wallet address starting with 0x (42 characters).';
      setActionError(msg);
      setAuditorFeedback({ tone: 'error', text: msg });
      return;
    }
    if (cleaned.toLowerCase() === account.toLowerCase()) {
      const msg =
        'You cannot add your own wallet as the auditor. Paste a different wallet address.';
      setActionError(msg);
      setAuditorFeedback({ tone: 'error', text: msg });
      return;
    }
    setBusyAction('grantAuditor');
    setActionError(null);
    setAuditorFeedback({ tone: 'info', text: 'Preparing timed auditor pass…' });
    try {
      const hash = await grantAuditorPass(
        getPublicClient(),
        walletClient,
        account,
        activePlanId,
        cleaned as Address,
        Number(auditorDuration),
        (msg) => {
          setStatusMessage(msg);
          setAuditorFeedback({ tone: 'info', text: msg });
        },
      );
      setAuditorTxHash(hash);
      setAuditorAddr('');
      setAuditorFeedback({
        tone: 'info',
        text: `Timed pass granted to ${shortHex(cleaned, 6, 4)} for Plan #${activePlanId}.`,
      });
      await Promise.all([refreshChain(), refreshWalletState(account)]);
    } catch (err) {
      const raw =
        err && typeof err === 'object' && 'shortMessage' in err && typeof err.shortMessage === 'string'
          ? err.shortMessage
          : err instanceof Error
            ? err.message
            : 'Could not share access.';
      setActionError(raw);
      setAuditorFeedback({ tone: 'error', text: raw });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeAuditor = async () => {
    if (!account || !walletClient) return;
    setBusyAction('revokeAuditor');
    setActionError(null);
    setAuditorFeedback({ tone: 'info', text: 'Preparing revocation…' });
    try {
      const hash = await revokeAuditorPass(
        getPublicClient(),
        walletClient,
        account,
        activePlanId,
        (msg) => {
          setStatusMessage(msg);
          setAuditorFeedback({ tone: 'info', text: msg });
        },
      );
      setAuditorTxHash(hash);
      setUnlocked(null);
      setAuditorFeedback({
        tone: 'info',
        text: `Auditor access canceled and all 7 codes on Plan #${activePlanId} were rotated.`,
      });
      await Promise.all([refreshChain(), refreshWalletState(account)]);
    } catch (err) {
      const raw =
        err && typeof err === 'object' && 'shortMessage' in err && typeof err.shortMessage === 'string'
          ? err.shortMessage
          : err instanceof Error
            ? err.message
            : 'Could not cancel access.';
      setActionError(raw);
      setAuditorFeedback({ tone: 'error', text: raw });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAclProbe = async () => {
    if (!account) return;
    setBusyAction('aclProbe');
    setActionError(null);
    try {
      const res = await testLiveAclCheck(ensureSdk(), getPublicClient(), '1', setStatusMessage);
      setAclProbe(res);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Access check failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const setupReady = Boolean(walletState?.hasCUsdcBalance && walletState?.isVaultOperatorOnCUsdc);
  const hasOwnedPlan = Boolean(
    activePlanId && (ownedPlanIds.includes(activePlanId) || sessionPlanCreated),
  );
  const currentStage: 'connect' | 'setup' | 'plan' | 'buy' = !account
    ? 'connect'
    : !setupReady
      ? 'setup'
      : ownedPlanIds.length === 0 && !sessionPlanCreated
        ? 'plan'
        : 'buy';
  const stageIndex =
    currentStage === 'connect' ? 0 : currentStage === 'setup' ? 1 : currentStage === 'plan' ? 2 : 3;

  const openMoreOptions = () => {
    setMoreOpen(true);
    setTimeout(() => {
      moreRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const activeAuditorPlan =
    auditorPlans.find((p) => p.programId === viewedPlanId) ?? null;
  const isAuditorMode = Boolean(
    activeAuditorPlan && !ownedPlanIds.includes(viewedPlanId),
  );
  const totalVisiblePlans = ownedPlanIds.length + auditorPlans.length;
  const currentPlanAuditor = activePlanId
    ? (ownedPlanAuditors[activePlanId] ?? null)
    : null;

  const budgetTargetNum = unlocked?.planReadout
    ? Number(unlocked.planReadout.targetBudgetFormatted.replace(/,/g, ''))
    : 0;
  const budgetSpentNum = unlocked?.planReadout
    ? Number(unlocked.planReadout.reportedSpendFormatted.replace(/,/g, ''))
    : 0;
  const filledSegments =
    unlocked?.planReadout && budgetTargetNum > 0
      ? Math.min(12, Math.round((budgetSpentNum / budgetTargetNum) * 12))
      : 0;

  return (
    <div className="cd-root">
      {/* Compact Friendly Top Strip */}
      <section className="cd-hero cd-hero-compact" aria-labelledby="cd-hero-title">
        <div className="cd-hero-copy">
          <div className="cd-eyebrow">
            <Shield size={13} />
            <span>Free BNB Practice Network · No Real Money</span>
          </div>
          <h2 id="cd-hero-title" className="cd-hero-title cd-hero-title-metal">
            <span>Buy practice Nvidia stock privately —</span>
            <LiquidMetalText text="step by step." active={motionEnabled} />
          </h2>
          <p className="cd-hero-sub">
            Use free play money to set a secret budget, buy in small steps without tipping off
            watchers, and unlock your real balances only on your screen.
          </p>

          {/* 4-Stage Visual Journey Progress (demo_1 Rule 3) */}
          <ol className="cd-stepper" aria-label="Private buying progress">
            {[
              { id: 'connect', label: 'Connect' },
              { id: 'setup', label: 'Play Money' },
              { id: 'plan', label: 'Secret Plan' },
              { id: 'buy', label: 'Buy Privately' },
            ].map((step, idx) => {
              const state = idx < stageIndex ? 'done' : idx === stageIndex ? 'active' : 'todo';
              return (
                <li key={step.id} className={`cd-stepper-item ${state}`}>
                  <span className="cd-stepper-dot" aria-hidden="true">
                    {state === 'done' ? <Check size={11} strokeWidth={2.8} /> : idx + 1}
                  </span>
                  <span className="cd-stepper-label">{step.label}</span>
                </li>
              );
            })}
          </ol>

          <div className="cd-mode-row">
            <button
              type="button"
              className="cd-link-ghost"
              onClick={() => onNavigate('bnb-market')}
            >
              <span>Check BNB Stock Pools</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="cd-telemetry cd-telemetry-compact">
          <div className="cd-telemetry-head">
            <span className="cd-telemetry-title">Live Desk Status</span>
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
          <div className="cd-telemetry-grid">
            <div className="cd-stat">
              <span className="cd-stat-label">Nvidia practice price</span>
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
                  : 'Live Chain 97 feed'}
              </span>
            </div>
            <div className="cd-stat">
              <span className="cd-stat-label">Seller Desk &amp; Plans</span>
              <strong className="cd-stat-val cd-ok">
                {snapshot?.deskOperatorReady ?? true ? 'Funded & Atomic' : 'Not funded'}
              </strong>
              <span className="cd-stat-note">
                {snapshot ? `${snapshot.totalPlans} plans created` : '50,000 practice shares'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {handoffStock && !handoffStock.toUpperCase().includes('NVDA') && (
        <div className="cd-handoff-bar" role="note">
          <div className="cd-handoff-copy">
            <Info size={15} />
            <span>
              You checked <strong>{handoffStock}</strong> in BNB Stock Pools. This practice desk
              currently settles Nvidia (<strong>cNVDAB</strong>) on testnet — mainnet deploys one
              vault per stock ticker.
            </span>
          </div>
          {onDismissHandoff && (
            <button
              type="button"
              className="cd-handoff-close"
              onClick={onDismissHandoff}
            >
              Got it
            </button>
          )}
        </div>
      )}

      {/* Live Status Banner */}
      <div className="cd-live-region" role="status" aria-live="polite">
        {statusMessage && (
          <div className="cd-status-bar info">
            <CheckCircle2 size={15} />
            <span>{statusMessage}</span>
          </div>
        )}
        {actionError && (
          <div className="cd-status-bar error">
            <AlertTriangle size={15} />
            <span>{actionError}</span>
          </div>
        )}
      </div>

      {/* Main Always-Visible Buying Desk */}
      <section className="cd-desk-grid" aria-label="Private buying steps">
        {/* Left Column: Steps 1 -> 2 -> 3 */}
        <div className="cd-col">
          {/* Step 1: Connect & Free Play Money */}
          <div className="card cd-section">
            <div className="cd-step-head">
              <span className="cd-step-num">1</span>
              <div>
                <h3 className="cd-card-title">Connect &amp; Get Free Play Money</h3>
                <p className="cd-card-sub">
                  Approve 4 quick free prompts (~20 sec) to lock $50,000 in practice dollars. That
                  one-time setup shows $50,000 publicly — privacy protects every step afterwards.
                </p>
              </div>
            </div>

            {!account ? (
              <div className="cd-connect-box">
                <button
                  type="button"
                  className={currentStage === 'connect' ? 'cta-obsidian' : 'cd-secondary-btn'}
                  onClick={() => void handleConnect()}
                  disabled={busyAction !== null}
                >
                  <span>
                    {busyAction === 'connect' ? 'Connecting…' : 'Connect Wallet'}
                  </span>
                  {currentStage === 'connect' && (
                    <span className="cta-lime-badge">
                      <Wallet size={13} strokeWidth={2.4} />
                    </span>
                  )}
                </button>
                <a
                  href={BNB_FAUCET_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="cd-ext-link"
                >
                  <span>Need free practice BNB for fees?</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            ) : (
              <div className="cd-wallet-ready">
                <div className="cd-kv-grid">
                  <div>
                    <span className="cd-metric-k">Wallet</span>
                    <strong className="mono cd-wallet-nowrap">{shortHex(account, 8, 6)}</strong>
                  </div>
                  <div>
                    <span className="cd-metric-k">Practice BNB</span>
                    <strong className="tabular">{walletState?.tbnbFormatted ?? '—'} tBNB</strong>
                  </div>
                  <div>
                    <span className="cd-metric-k">Play dollars</span>
                    <strong className={walletState?.hasCUsdcBalance ? 'cd-ok' : 'cd-warn'}>
                      {walletState?.hasCUsdcBalance ? 'Ready' : 'Not set up yet'}
                    </strong>
                  </div>
                  <div>
                    <span className="cd-metric-k">Vault permission</span>
                    <strong className={walletState?.isVaultOperatorOnCUsdc ? 'cd-ok' : 'cd-warn'}>
                      {walletState?.isVaultOperatorOnCUsdc ? 'Approved' : 'Needs approval'}
                    </strong>
                  </div>
                </div>

                <div className="cd-btn-row">
                  <button
                    type="button"
                    className={currentStage === 'setup' ? 'cta-obsidian' : 'cd-secondary-btn'}
                    onClick={() => void handleOneClickSetup()}
                    disabled={busyAction !== null || setupReady}
                  >
                    <span>
                      {setupReady
                        ? 'Play Money Ready'
                        : busyAction === 'setup'
                          ? 'Setting up…'
                          : 'Get $50,000 Practice Dollars'}
                    </span>
                    {currentStage === 'setup' && (
                      <span className="cta-lime-badge">
                        <CheckCircle2 size={13} strokeWidth={2.4} />
                      </span>
                    )}
                  </button>
                  <a
                    href={BNB_FAUCET_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="cd-ext-link"
                  >
                    <span>Practice BNB Faucet</span>
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    className="cd-disconnect-btn"
                    onClick={() => void handleDisconnect()}
                    disabled={busyAction !== null}
                  >
                    <LogOut size={13} />
                    <span>Disconnect</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Set Your Secret Buying Plan */}
          <form
            className="card cd-section"
            aria-labelledby="cd-launch-title"
            onSubmit={(e) => void handleCreatePlan(e)}
          >
            <div className="cd-step-head">
              <span className="cd-step-num">2</span>
              <div>
                <h3 id="cd-launch-title" className="cd-card-title">
                  Set Your Secret Buying Plan
                </h3>
                <p className="cd-card-sub">
                  Pick your secret spending limits before you start buying. Outsiders cannot read
                  these numbers.
                </p>
              </div>
            </div>

            <div className="cd-form-grid">
              <div className="cd-field">
                <label htmlFor="cd-target-usd">Total hidden budget (USD)</label>
                <input
                  id="cd-target-usd"
                  name="targetUsd"
                  type="text"
                  inputMode="decimal"
                  value={targetUsd}
                  onChange={(e) => setTargetUsd(e.target.value)}
                  required
                />
              </div>
              <div className="cd-field">
                <label htmlFor="cd-clip-cap">Max per buy (USD)</label>
                <input
                  id="cd-clip-cap"
                  name="perClipCapUsd"
                  type="text"
                  inputMode="decimal"
                  value={perClipCapUsd}
                  onChange={(e) => setPerClipCapUsd(e.target.value)}
                  required
                />
              </div>
              <div className="cd-field">
                <label htmlFor="cd-max-drift">Max price rise allowed (%)</label>
                <input
                  id="cd-max-drift"
                  name="maxDeviationPct"
                  type="text"
                  inputMode="decimal"
                  value={maxDeviationPct}
                  onChange={(e) => setMaxDeviationPct(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className={currentStage === 'plan' ? 'cta-obsidian' : 'cd-secondary-btn'}
              disabled={!account || !setupReady || busyAction !== null}
            >
              <span>
                {busyAction === 'createPlan'
                  ? 'Locking & starting…'
                  : 'Lock Rules & Start Plan'}
              </span>
              {currentStage === 'plan' && (
                <span className="cta-lime-badge">
                  <Lock size={13} strokeWidth={2.4} />
                </span>
              )}
            </button>

            {busyAction === 'createPlan' && (
              <div className="cd-encrypt-progress" role="status">
                <RefreshCw size={14} className="spin" />
                <span>
                  Step 1 of 2: Locking your numbers locally (~5–8 sec) → Step 2 of 2: Confirm in
                  your wallet.
                </span>
              </div>
            )}

            <p className="cd-note">
              Your browser locks these numbers locally for a few seconds before your wallet pops up.
            </p>
          </form>

          {/* Step 3: Buy a Slice Privately */}
          <form
            className="card cd-section"
            aria-labelledby="cd-run-title"
            onSubmit={(e) => void handleRunClip(e)}
          >
            <div className="cd-step-head">
              <span className="cd-step-num">3</span>
              <div>
                <h3 id="cd-run-title" className="cd-card-title">
                  Buy a Slice Privately
                </h3>
                <p className="cd-card-sub">
                  If the amount fits your secret plan, shares move to your wallet. If it goes over
                  your limit, it quietly sends $0 instead of tipping off watchers.
                </p>
              </div>
            </div>

            <div className="cd-form-grid two">
              <div className="cd-field">
                <label htmlFor="cd-active-plan">Plan ID</label>
                {ownedPlanIds.length > 1 ? (
                  <select
                    id="cd-active-plan"
                    name="activePlanId"
                    value={activePlanId}
                    onChange={(e) => setActivePlanId(e.target.value)}
                  >
                    {ownedPlanIds.map((id) => (
                      <option key={id} value={id}>
                        Plan #{id}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="cd-active-plan"
                    name="activePlanId"
                    type="text"
                    inputMode="numeric"
                    placeholder="Create in Step 2"
                    value={activePlanId}
                    onChange={(e) => setActivePlanId(e.target.value)}
                    readOnly={!hasOwnedPlan}
                    required
                  />
                )}
              </div>
              <div className="cd-field">
                <label htmlFor="cd-step-usd">Amount to buy (USD)</label>
                <input
                  id="cd-step-usd"
                  name="clipUsd"
                  type="text"
                  inputMode="decimal"
                  value={clipUsd}
                  onChange={(e) => setClipUsd(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="cd-preset-row">
              {STEP_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`cd-preset-btn ${clipUsd === amt ? 'active' : ''}`}
                  onClick={() => setClipUsd(amt)}
                >
                  ${Number(amt).toLocaleString('en-US')}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className={currentStage === 'buy' ? 'cta-obsidian' : 'cd-secondary-btn'}
              disabled={!account || !setupReady || !hasOwnedPlan || busyAction !== null}
            >
              <span>
                {busyAction === 'runClip'
                  ? 'Sending private buy…'
                  : `Buy $${Number(clipUsd || 0).toLocaleString('en-US')} Privately`}
              </span>
              {currentStage === 'buy' && (
                <span className="cta-lime-badge">
                  <ArrowRight size={13} strokeWidth={2.4} />
                </span>
              )}
            </button>

            {account && setupReady && !hasOwnedPlan && (
              <p className="cd-note">
                Complete Step 2 above first — your Plan ID will fill in here automatically.
              </p>
            )}

            {busyAction === 'runClip' && (
              <div className="cd-encrypt-progress" role="status">
                <RefreshCw size={14} className="spin" />
                <span>
                  Step 1 of 2: Encrypting your buy amount (~5 sec) → Step 2 of 2: Confirm in your
                  wallet.
                </span>
              </div>
            )}

            {sessionClips.length > 0 && (
              <div className="cd-table-wrap">
                <table className="cd-table">
                  <thead>
                    <tr>
                      <th>Plan</th>
                      <th>Fee (gas)</th>
                      <th>Lines</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessionClips.map((c) => (
                      <tr key={c.id}>
                        <td className="tabular">#{c.programId}</td>
                        <td className="tabular cd-wallet-nowrap">{c.gasUsed}</td>
                        <td className="tabular">{c.logCount}</td>
                        <td>
                          <a
                            href={bscScanTxUrl(c.txHash)}
                            target="_blank"
                            rel="noreferrer"
                            className="cd-tx-link mono"
                          >
                            {shortHex(c.txHash, 8, 5)} <ExternalLink size={11} />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </form>
        </div>

        {/* Right Column: Brushed-Silver Vault Centerpiece + Quick Actions + More Options */}
        <div className="cd-col">
          <div className="card cd-section cd-vault-shell">
            {totalVisiblePlans > 1 && (
              <div className="cd-view-switcher" role="group" aria-label="Choose plan to view">
                {ownedPlanIds.map((id) => (
                  <button
                    key={`own-${id}`}
                    type="button"
                    className={`cd-view-pill ${viewedPlanId === id ? 'active' : ''}`}
                    onClick={() => {
                      setViewedPlanId(id);
                      setActivePlanId(id);
                      setUnlocked(null);
                    }}
                  >
                    My Plan #{id}
                  </button>
                ))}
                {auditorPlans
                  .filter((p) => !ownedPlanIds.includes(p.programId))
                  .map((p) => (
                    <button
                      key={`aud-${p.programId}`}
                      type="button"
                      className={`cd-view-pill auditor ${viewedPlanId === p.programId ? 'active' : ''}`}
                      onClick={() => {
                        setViewedPlanId(p.programId);
                        setUnlocked(null);
                      }}
                    >
                      Audit #{p.programId}
                    </button>
                  ))}
              </div>
            )}

            <div className={`cd-vault-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}>
              <div className="cd-vault-top">
                <span className="cd-vault-brand">
                  {isAuditorMode ? 'AUDITOR VIEW · READ-ONLY' : 'STOCKLEDGER PRIVATE VAULT'}
                </span>
                <span className="cd-vault-chip" aria-hidden="true">
                  {unlocked ? <Unlock size={13} /> : <Lock size={13} />}
                </span>
              </div>

              <div className="cd-vault-hero-bal">
                <span className="cd-vault-bal-label">
                  {isAuditorMode ? 'Shared Plan Spent' : 'Practice Dollars Left'}
                </span>
                <strong className="cd-vault-bal-num tabular">
                  {isAuditorMode
                    ? unlocked?.planReadout
                      ? `$${unlocked.planReadout.reportedSpendFormatted}`
                      : '••••••'
                    : unlocked
                      ? `$${unlocked.cUsdcFormatted}`
                      : '••••••'}
                </strong>
              </div>

              <div className="cd-vault-footer">
                <div>
                  <span className="cd-vault-meta-k">
                    {isAuditorMode ? 'Shared Plan Budget' : 'Practice Nvidia Shares'}
                  </span>
                  <strong className="cd-vault-meta-v tabular">
                    {isAuditorMode
                      ? unlocked?.planReadout
                        ? `$${unlocked.planReadout.targetBudgetFormatted}`
                        : 'Click Unlock to read'
                      : unlocked
                        ? `${unlocked.cNvdabFormatted} shares`
                        : 'Hidden on-chain'}
                  </strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="cd-vault-meta-k">
                    {isAuditorMode ? 'Shared Plan' : 'Active Plan'}
                  </span>
                  <strong className="cd-vault-meta-v mono">
                    {viewedPlanId ? `#${viewedPlanId}` : 'No plan yet'}
                  </strong>
                </div>
              </div>
            </div>

            {isAuditorMode && activeAuditorPlan && (
              <div className="cd-auditor-banner" role="note">
                <KeyRound size={15} />
                <span>
                  Read-only pass shared by{' '}
                  <strong className="mono">{shortHex(activeAuditorPlan.owner, 6, 4)}</strong> ·
                  expires in <strong>{formatTimeLeft(activeAuditorPlan.expiresAt)}</strong>. Click{' '}
                  <strong>Unlock</strong> below and sign one free pop-up — no play money or BNB
                  fees needed.
                </span>
              </div>
            )}

            {/* 12-Segment Secret Budget Progress Bar (demo2 Rule 7) */}
            <div className="cd-seg-wrap">
              <div className="cd-seg-head">
                <span>Secret budget progress</span>
                <strong className="tabular">
                  {unlocked?.planReadout
                    ? `$${unlocked.planReadout.reportedSpendFormatted} / $${unlocked.planReadout.targetBudgetFormatted}`
                    : 'Locked until you sign'}
                </strong>
              </div>
              <div className="cd-seg-bar" role="progressbar" aria-valuenow={filledSegments} aria-valuemin={0} aria-valuemax={12} aria-label="Secret budget progress">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className={`cd-seg-cell ${i < filledSegments ? 'filled' : ''}`}
                  />
                ))}
              </div>
            </div>

            {/* Quick Action Strip Directly Under Centerpiece (demo2 Rule 4) */}
            <div className="cd-quick-actions" role="group" aria-label="Vault quick actions">
              <button
                type="button"
                className="cd-qa-btn"
                onClick={() => void handleUnlock()}
                disabled={!account || busyAction !== null}
                title={account ? 'Reveal your private numbers on this screen' : 'Connect your wallet first'}
              >
                <Unlock size={15} />
                <span>{busyAction === 'unlock' ? 'Opening…' : 'Unlock'}</span>
              </button>
              <button
                type="button"
                className="cd-qa-btn"
                onClick={openMoreOptions}
              >
                <KeyRound size={15} />
                <span>Auditor</span>
              </button>
              <button
                type="button"
                className="cd-qa-btn"
                onClick={openMoreOptions}
              >
                <ShieldAlert size={15} />
                <span>Test Lock</span>
              </button>
              <button
                type="button"
                className="cd-qa-btn"
                onClick={() => onNavigate('sources')}
              >
                <FileText size={15} />
                <span>Receipts</span>
              </button>
            </div>

            {unlocked?.planReadout ? (
              <div className="cd-kv-grid cd-vault-details">
                <div>
                  <span className="cd-metric-k">Max per buy</span>
                  <strong className="tabular">
                    ${unlocked.planReadout.perClipCapFormatted}
                  </strong>
                </div>
                <div>
                  <span className="cd-metric-k">Max price rise</span>
                  <strong className="tabular">
                    {unlocked.planReadout.maxDeviationPctFormatted}%
                  </strong>
                </div>
                <div>
                  <span className="cd-metric-k">Last buy result</span>
                  <strong className={unlocked.planReadout.lastClipFilled ? 'cd-ok' : 'cd-warn'}>
                    {unlocked.planReadout.lastClipFilled
                      ? `Bought ($${unlocked.planReadout.lastClipUsdcFormatted})`
                      : 'Quietly skipped ($0)'}
                  </strong>
                </div>
                <div>
                  <span className="cd-metric-k">Last shares bought</span>
                  <strong className="tabular">
                    {unlocked.planReadout.lastClipSharesFormatted} shares
                  </strong>
                </div>
              </div>
            ) : unlocked?.planNote ? (
              <p className="cd-note">{unlocked.planNote}</p>
            ) : (
              <p className="cd-note">
                Only your wallet can unlock these numbers. Exact tokens:{' '}
                <span className="mono">cUSDCMock</span> &amp; <span className="mono">cNVDAB</span>.
              </p>
            )}
          </div>

          {/* Tucked Secondary Controls */}
          <details
            ref={moreRef}
            open={moreOpen}
            onToggle={(e) => setMoreOpen((e.currentTarget as HTMLDetailsElement).open)}
            className="cd-more-details"
          >
            <summary className="cd-more-summary">
              <span>More options: Share with an Auditor &amp; Test Access</span>
              <ChevronDown size={16} className="cd-more-chevron" />
            </summary>

            <div className="cd-more-body">
              <form
                className="cd-more-card"
                aria-labelledby="cd-auditor-title"
                onSubmit={(e) => void handleGrantAuditor(e)}
              >
                <div className="cd-step-head">
                  <span className="cd-step-num dark">
                    <KeyRound size={14} />
                  </span>
                  <div>
                    <h4 id="cd-auditor-title" className="cd-card-title">
                      Temporary Auditor Pass
                    </h4>
                    <p className="cd-card-sub">
                      Give a trusted reviewer timed read access to{' '}
                      {activePlanId ? `Plan #${activePlanId}` : 'your active plan'}. Canceling
                      scrambles all 7 saved numbers so future updates stay blocked.
                    </p>
                  </div>
                </div>

                <div className="cd-form-grid two">
                  <div className="cd-field">
                    <label htmlFor="cd-auditor-addr">Reviewer wallet address</label>
                    <input
                      id="cd-auditor-addr"
                      name="auditorAddr"
                      type="text"
                      placeholder="0x..."
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={auditorAddr}
                      onChange={(e) => setAuditorAddr(e.target.value)}
                      required
                    />
                  </div>
                  <div className="cd-field">
                    <label htmlFor="cd-auditor-exp">How long?</label>
                    <select
                      id="cd-auditor-exp"
                      name="auditorDuration"
                      value={auditorDuration}
                      onChange={(e) => setAuditorDuration(e.target.value)}
                    >
                      <option value="900">15 minutes</option>
                      <option value="3600">1 hour</option>
                      <option value="86400">24 hours</option>
                    </select>
                  </div>
                </div>

                <div className="cd-btn-row">
                  <button
                    type="submit"
                    className="cd-secondary-btn"
                    disabled={!account || !hasOwnedPlan || busyAction !== null}
                  >
                    <KeyRound size={13} />
                    <span>
                      {busyAction === 'grantAuditor' ? 'Sharing…' : 'Give Timed Pass'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cd-danger-btn"
                    onClick={() => void handleRevokeAuditor()}
                    disabled={!account || !hasOwnedPlan || busyAction !== null}
                  >
                    {busyAction === 'revokeAuditor' ? 'Canceling…' : 'Cancel & Re-lock'}
                  </button>
                </div>

                {currentPlanAuditor && (
                  <div className="cd-auditor-banner" role="status">
                    <KeyRound size={15} />
                    <span>
                      Active auditor on Plan #{activePlanId}:{' '}
                      <strong className="mono">
                        {shortHex(currentPlanAuditor.auditor, 6, 4)}
                      </strong>{' '}
                      · expires in{' '}
                      <strong>{formatTimeLeft(currentPlanAuditor.expiresAt)}</strong>.
                    </span>
                  </div>
                )}

                {!account ? (
                  <p className="cd-note">
                    Connect the plan owner’s wallet in Step 1 first.
                  </p>
                ) : !hasOwnedPlan ? (
                  <p className="cd-note">
                    Only the plan owner can add or remove an auditor. Switch to your owner wallet
                    (or create a plan in Step 2).
                  </p>
                ) : null}

                {auditorFeedback && (
                  <div
                    className={`cd-status-bar ${auditorFeedback.tone}`}
                    role={auditorFeedback.tone === 'error' ? 'alert' : 'status'}
                  >
                    {auditorFeedback.tone === 'error' ? (
                      <AlertTriangle size={15} />
                    ) : (
                      <CheckCircle2 size={15} />
                    )}
                    <span>{auditorFeedback.text}</span>
                  </div>
                )}

                {auditorTxHash && (
                  <a
                    href={bscScanTxUrl(auditorTxHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="cd-tx-link mono"
                  >
                    <span>Latest receipt: {shortHex(auditorTxHash, 10, 6)}</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </form>

              <div className="cd-more-card">
                <div className="cd-step-head">
                  <span className="cd-step-num dark">
                    <ShieldAlert size={14} />
                  </span>
                  <div>
                    <h4 className="cd-card-title">Try Peeking at Demo Plan #1</h4>
                    <p className="cd-card-sub">
                      Check whether your wallet is allowed to read someone else’s buying plan.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="cd-secondary-btn"
                  onClick={() => void handleAclProbe()}
                  disabled={!account || busyAction !== null}
                >
                  {busyAction === 'aclProbe'
                    ? 'Checking access…'
                    : 'Test Access on Plan #1'}
                </button>

                {aclProbe && (
                  <div className={`cd-probe-box ${aclProbe.allowed ? 'ok' : 'blocked'}`}>
                    {aclProbe.allowed ? (
                      <>
                        <strong>Allowed — you own or audit Plan #1.</strong>
                        <span>Total spent: ${aclProbe.clearUsd}</span>
                      </>
                    ) : (
                      <>
                        <strong>Blocked — outsiders cannot read Plan #1.</strong>
                        <span>The privacy server refused your wallet ({aclProbe.errorName}).</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </details>
        </div>
      </section>

      {/* Quiet Link to Full Judge Proofs & Honest Limits */}
      <footer className="cd-proof-banner">
        <span>
          Looking for live receipts, verified contracts, permission tests, or honest limits?
        </span>
        <button
          type="button"
          className="cd-secondary-btn"
          onClick={() => onNavigate('sources')}
        >
          <span>View Proofs &amp; Limits</span>
          <ArrowRight size={14} />
        </button>
      </footer>
    </div>
  );
}
