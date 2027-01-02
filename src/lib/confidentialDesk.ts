import {
  createPublicClient,
  createWalletClient,
  custom,
  formatEther,
  formatUnits,
  http,
  parseAbi,
  parseEventLogs,
  parseGwei,
  parseUnits,
  type Address,
  type EIP1193Provider,
  type Hex,
  type PublicClient,
  type WalletClient,
} from 'viem';
import { bscTestnet as viemBscTestnet } from 'viem/chains';
import { ZamaSDK } from '@zama-fhe/sdk';
import { bscTestnet as zamaBscTestnet } from '@zama-fhe/sdk/chains';
import { createConfig } from '@zama-fhe/sdk/viem';
import { web } from '@zama-fhe/sdk/web';

export const BSC_TESTNET_CHAIN_ID = 97;
export const BSC_TESTNET_RPC = 'https://data-seed-prebsc-1-s1.bnbchain.org:8545';
export const BSCSCAN_BASE = 'https://testnet.bscscan.com';
export const BNB_FAUCET_URL = 'https://www.bnbchain.org/en/testnet-faucet';

export const CONTRACTS = {
  MOCK_NVDAB: '0x076548BdcB7036D192F9BD54b70A80e362B1Cd03' as Address,
  CONFIDENTIAL_NVDAB: '0x5bFe4098da470978D7558Bf80c61DA51CA49B73D' as Address,
  USDC_MOCK: '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC' as Address,
  CUSDC_MOCK: '0xbD875FBC6048461f703691793049Da082CeF9e78' as Address,
  STOCK_PRICE_ORACLE: '0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44' as Address,
  ACCUMULATION_VAULT: '0xdc3266b43A87381189142C2436494C0826d93179' as Address,
  DESK_SELLER_ADDRESS: '0x7e38e157dDB06deEdb721DBA25A59E17c574AB6f' as Address,
} as const;

const ZERO_HANDLE =
  '0x0000000000000000000000000000000000000000000000000000000000000000' as Hex;
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000' as Address;
const FOREVER_UINT48 = 281474976710655;
const LEGACY_GAS_PRICE = parseGwei('1');
const PRACTICE_USDC_WRAP_AMOUNT = 50_000_000_000n; // $50,000 USDCMock (6 decimals)

export const erc20Abi = parseAbi([
  'function balanceOf(address owner) view returns (uint256)',
  'function mint(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
]);

export const cUsdcAbi = parseAbi([
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function isOperator(address holder, address spender) view returns (bool)',
  'function setOperator(address operator, uint48 until)',
  'function confidentialBalanceOf(address account) view returns (bytes32)',
]);

export const cStockAbi = parseAbi([
  'function isOperator(address holder, address spender) view returns (bool, bytes32)',
  'function confidentialBalanceOf(address account) view returns (bytes32)',
]);

export const oracleAbi = parseAbi([
  'function getPrice(address token) view returns (uint64 price6, uint64 updatedAt)',
  'function feeds(address token) view returns (uint64 price6, uint64 updatedAt, bytes32 symbol, bool active)',
  'function maxStaleness() view returns (uint64)',
]);

export const vaultAbi = parseAbi([
  'event ProgramCreated(uint256 indexed programId, address indexed owner, uint64 anchorPrice6)',
  'event ClipProcessed(uint256 indexed programId, address indexed owner, uint64 indexed clipSeq, uint64 oraclePrice6)',
  'function nextProgramId() view returns (uint256)',
  'function deskInventoryReady() view returns (bool)',
  'function createProgram(bytes32 encTargetBudget, bytes32 encPerClipCap, bytes32 encMaxDeviationBps, bytes inputProof) returns (uint256 programId)',
  'function executeClip(uint256 programId, bytes32 encClipUsdc, bytes inputProof)',
  'function grantAuditor(uint256 programId, address auditor, uint64 expiresAt)',
  'function revokeAuditor(uint256 programId)',
  'function closeProgram(uint256 programId)',
  'function getProgramMeta(uint256 programId) view returns (address owner, address auditor, uint64 auditorExpiresAt, uint64 anchorPrice6, uint64 clipSeq, bool active)',
  'function getProgramHandles(uint256 programId) view returns (bytes32 targetBudget, bytes32 perClipCap, bytes32 maxDeviationBps, bytes32 reportedSpend, bytes32 lastClipUsdc, bytes32 lastClipShares, bytes32 lastClipFilled)',
]);

export const VERIFIED_LIVE_EVIDENCE = {
  verifiedAt: '2026-12-29T18:16:17.292Z',
  oraclePriceFormatted: '140.235',
  buyerAddress: '0xBaD325Ab629314358Ee25A82578B5DA63c099A9D',
  deskAddress: CONTRACTS.DESK_SELLER_ADDRESS,
  createProgramTx: '0x8eaf1c11f5c4b46f223e274d1082ccabe399f43a7737e4733aa5077d5feb4cdb',
  sourcify: [
    {
      name: 'MockNVDAB (mNVDAB)',
      address: CONTRACTS.MOCK_NVDAB,
      jobId: '2cae0853-c796-40fd-8a86-dc39e7de70db',
      status: 'exact_match',
    },
    {
      name: 'ConfidentialNVDAB (cNVDAB)',
      address: CONTRACTS.CONFIDENTIAL_NVDAB,
      jobId: 'e3ad32fb-f2a9-4601-9c8c-b0e2f2958d83',
      status: 'exact_match',
    },
    {
      name: 'StockPriceOracle',
      address: CONTRACTS.STOCK_PRICE_ORACLE,
      jobId: '6af911b1-5ca2-4909-bc81-ebda7955501f',
      status: 'exact_match',
    },
    {
      name: 'ConfidentialAccumulationProgram (V2)',
      address: CONTRACTS.ACCUMULATION_VAULT,
      jobId: '8135cfd6-980c-434c-b92b-ba64fcad9d75',
      status: 'exact_match',
    },
  ],
  clips: [
    {
      step: 1,
      label: 'Step 1 ($10,000)',
      hiddenOutcome: 'Bought shares ($10K / $25K)',
      outcomeTone: 'fill' as const,
      gasUsed: '1,741,255',
      logCount: 74,
      txHash: '0xfe130550fcfef098313420628b295b46f468a601337af80645f2a233f378000f',
      blockNumber: '151347751',
    },
    {
      step: 2,
      label: 'Step 2 ($10,000)',
      hiddenOutcome: 'Bought shares ($20K / $25K)',
      outcomeTone: 'fill' as const,
      gasUsed: '1,743,267',
      logCount: 74,
      txHash: '0x0ea034c33a42d36236e582050275093cd48023d75fa7eabb146396ab9d1f7a4b',
      blockNumber: '151347777',
    },
    {
      step: 3,
      label: 'Step 3 ($10,000)',
      hiddenOutcome: 'Silent zero-fill (over $25K cap)',
      outcomeTone: 'skip' as const,
      gasUsed: '1,743,267',
      logCount: 74,
      txHash: '0x08ce8152783e7d292609b04bcbca6319df5bcb1d4117b4276c41e84a95df3ae4',
      blockNumber: '151347800',
    },
  ],
  priceDriftProof: {
    programId: '2',
    anchorPrice: '$140.235',
    bumpedPrice: '$144.442',
    bumpPct: '+3.00%',
    hiddenCapPct: '2.00%',
    reportedSpend: '$0',
    gasUsed: '1,741,807',
    logCount: 74,
    txHash: '0x2462c0cbea5344d4dd145464de0e2e98ef8dbb6d99d34a7c11699846e82ab9b8',
    blockNumber: '151347848',
  },
  decryptedSummary: {
    targetBudget: '$25,000',
    perClipCap: '$15,000',
    maxDrift: '2.00%',
    reportedSpend: '$20,000',
    lastClipUsdc: '$0',
    lastClipShares: '0',
    lastClipFilled: 'No (silent skip)',
    buyerCUsdc: '$60,000',
    buyerCNvdab: '1,284.080472',
  },
  strangerRefusal: {
    address: '0x7e7fE6A13b1E9A43Ed90B3b088886848B26a7Fa5',
    errorName: 'NotEntitledError',
    errorCode: 'NOT_ENTITLED',
  },
  threeWalletAclProof: {
    verifiedAt: '2026-12-29T18:19:13.834Z',
    auditorAddress: '0x9BFD67B72f7a838532fd6779BF0d7F3822626Ea2',
    strangerAddress: '0xc74928d62E522fdb170E302b110C13698582f211',
    grantAuditorTx: '0xe3da31234d8342422a52dfc96d65ec750f2d65ed7faa0916b8f6ecdbcfc1e4ce',
    grantAuditorBlock: '151348241',
    revokeAuditorTx: '0xea4ec18f76be2c741dccc1ff92ffe4d935d52ecb6783352b174981bd8069f2c4',
    revokeAuditorBlock: '151348277',
    rotatedHandleCount: 7,
    permittedCount: 6,
    permittedTotal: 6,
    refusedCount: 6,
    refusedTotal: 6,
  },
  foundry: {
    passed: 24,
    failed: 0,
    globalLimit: 20_000_000,
    depthLimit: 5_000_000,
    hcu: [
      { action: 'Create buying plan', global: 2_033_288, depth: 381_032 },
      { action: 'Buying step (filled)', global: 5_298_352, depth: 3_173_064 },
      { action: 'Buying step (silent skip)', global: 5_298_352, depth: 3_173_064 },
      { action: 'Revoke auditor & rotate codes', global: 820_032, depth: 133_000 },
    ],
  },
} as const;

export interface LiveChainSnapshot {
  oraclePriceFormatted: string;
  oracleUpdatedAt: number;
  oracleMaxStaleness: number;
  oracleIsStale: boolean;
  totalPlans: number;
  deskOperatorReady: boolean;
  plan1Active: boolean;
  plan1ClipCount: number;
  plan1Owner: Address;
  plan1Auditor: Address;
  plan1AuditorExpiresAt: number;
  plan1Handles: {
    targetBudget: Hex;
    perClipCap: Hex;
    maxDeviationBps: Hex;
    reportedSpend: Hex;
    lastClipUsdc: Hex;
    lastClipShares: Hex;
    lastClipFilled: Hex;
  };
}

export interface WalletSetupState {
  tbnbFormatted: string;
  usdcMockFormatted: string;
  hasCUsdcBalance: boolean;
  hasCNvdabBalance: boolean;
  cUsdcHandle: Hex;
  cNvdabHandle: Hex;
  isVaultOperatorOnCUsdc: boolean;
}

export interface AuditorSharedPlan {
  programId: string;
  owner: Address;
  expiresAt: number;
}

export interface UserPlansState {
  ownedPlanIds: string[];
  latestOwnedPlanId: string | null;
  ownedPlanAuditors: Record<string, { auditor: Address; expiresAt: number }>;
  auditorPlans: AuditorSharedPlan[];
  latestAuditorPlanId: string | null;
}

export interface UnlockedPrivateState {
  cUsdcFormatted: string;
  cNvdabFormatted: string;
  planReadout: {
    programId: string;
    role: 'owner' | 'auditor';
    targetBudgetFormatted: string;
    perClipCapFormatted: string;
    maxDeviationPctFormatted: string;
    reportedSpendFormatted: string;
    lastClipUsdcFormatted: string;
    lastClipSharesFormatted: string;
    lastClipFilled: boolean;
  } | null;
  planNote: string | null;
}

export interface AclProbeResult {
  allowed: boolean;
  programId: string;
  clearUsd?: string;
  errorName?: string;
  errorCode?: string | null;
  message?: string;
}

export interface SessionClipReceipt {
  id: string;
  programId: string;
  clipUsd: string;
  gasUsed: string;
  logCount: number;
  blockNumber: string;
  txHash: Hex;
}

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

export function shortHex(value: string, head = 6, tail = 4): string {
  if (!value || value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function bscScanTxUrl(hash: string): string {
  return `${BSCSCAN_BASE}/tx/${hash}`;
}

export function bscScanAddressUrl(addr: string): string {
  return `${BSCSCAN_BASE}/address/${addr}`;
}

export function createReadOnlyPublicClient(): PublicClient {
  return createPublicClient({
    chain: viemBscTestnet,
    transport: http(BSC_TESTNET_RPC),
  });
}

export async function readLiveChainSnapshot(
  publicClient: PublicClient,
): Promise<LiveChainSnapshot> {
  const [feedTuple, maxStalenessRaw, nextId, deskReady, meta, handles] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.STOCK_PRICE_ORACLE,
      abi: oracleAbi,
      functionName: 'feeds',
      args: [CONTRACTS.CONFIDENTIAL_NVDAB],
    }),
    publicClient.readContract({
      address: CONTRACTS.STOCK_PRICE_ORACLE,
      abi: oracleAbi,
      functionName: 'maxStaleness',
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'nextProgramId',
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'deskInventoryReady',
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'getProgramMeta',
      args: [1n],
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'getProgramHandles',
      args: [1n],
    }),
  ]);

  const updatedAt = Number(feedTuple[1]);
  const maxStaleness = Number(maxStalenessRaw);
  const nowSec = Math.floor(Date.now() / 1000);
  const oracleIsStale = !feedTuple[3] || updatedAt === 0 || nowSec > updatedAt + maxStaleness;

  return {
    oraclePriceFormatted: formatUnits(feedTuple[0], 6),
    oracleUpdatedAt: updatedAt,
    oracleMaxStaleness: maxStaleness,
    oracleIsStale,
    totalPlans: Math.max(0, Number(nextId) - 1),
    deskOperatorReady: Boolean(deskReady),
    plan1Owner: meta[0],
    plan1Auditor: meta[1],
    plan1AuditorExpiresAt: Number(meta[2]),
    plan1ClipCount: Number(meta[4]),
    plan1Active: meta[5],
    plan1Handles: {
      targetBudget: handles[0],
      perClipCap: handles[1],
      maxDeviationBps: handles[2],
      reportedSpend: handles[3],
      lastClipUsdc: handles[4],
      lastClipShares: handles[5],
      lastClipFilled: handles[6],
    },
  };
}

export async function connectBscTestnetWallet(): Promise<{
  account: Address;
  walletClient: WalletClient;
  ethereum: EIP1193Provider;
}> {
  const ethereum = window.ethereum;
  if (!ethereum) {
    throw new Error('No browser wallet found. Install MetaMask or Rabby, then try again.');
  }

  const accounts = (await ethereum.request({
    method: 'eth_requestAccounts',
  })) as string[];
  const account = accounts[0] as Address | undefined;
  if (!account) {
    throw new Error('No wallet account was approved.');
  }

  const chainIdHex = (await ethereum.request({ method: 'eth_chainId' })) as string;
  if (parseInt(chainIdHex, 16) !== BSC_TESTNET_CHAIN_ID) {
    try {
      await ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x61' }],
      });
    } catch (switchErr) {
      const code =
        typeof switchErr === 'object' && switchErr && 'code' in switchErr
          ? Number((switchErr as { code: unknown }).code)
          : 0;
      if (code === 4902) {
        await ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: '0x61',
              chainName: 'BNB Smart Chain Testnet',
              nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
              rpcUrls: [BSC_TESTNET_RPC],
              blockExplorerUrls: [BSCSCAN_BASE],
            },
          ],
        });
      } else {
        throw switchErr;
      }
    }
  }

  const walletClient = createWalletClient({
    account,
    chain: viemBscTestnet,
    transport: custom(ethereum),
  });

  return { account, walletClient, ethereum };
}

export function createWalletClientForAccount(
  ethereum: EIP1193Provider,
  account: Address,
): WalletClient {
  return createWalletClient({
    account,
    chain: viemBscTestnet,
    transport: custom(ethereum),
  });
}

export async function disconnectBscTestnetWallet(
  ethereum?: EIP1193Provider | null,
): Promise<void> {
  if (!ethereum) return;
  try {
    await ethereum.request({
      method: 'wallet_revokePermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch {
    // Some older browser wallets do not support wallet_revokePermissions;
    // local state is still cleared so the user can reconnect cleanly.
  }
}

export function createBrowserZamaSdk(
  publicClient: PublicClient,
  walletClient: WalletClient,
  ethereum: EIP1193Provider,
): ZamaSDK {
  const chainConfig = {
    ...zamaBscTestnet,
    network: BSC_TESTNET_RPC,
  };

  return new ZamaSDK(
    createConfig({
      chains: [chainConfig],
      publicClient,
      walletClient,
      ethereum,
      relayers: {
        [chainConfig.id]: web({
          offloadEncrypt: 'auto',
        }),
      },
    }),
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function decryptWithClockSkewRetry<T>(
  fn: () => Promise<T>,
  onStatus?: (msg: string) => void,
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('requestValidity') || msg.includes('validation_failed')) {
      onStatus?.(
        'Your device clock is slightly ahead of Zama’s unlock server. Waiting 10 seconds and retrying once…',
      );
      await sleep(10_000);
      return await fn();
    }
    throw err;
  }
}

export async function readWalletSetupState(
  publicClient: PublicClient,
  account: Address,
): Promise<WalletSetupState> {
  const [tbnbWei, usdcBal, cUsdcHandle, cNvdabHandle, isOp] = await Promise.all([
    publicClient.getBalance({ address: account }),
    publicClient.readContract({
      address: CONTRACTS.USDC_MOCK,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [account],
    }),
    publicClient.readContract({
      address: CONTRACTS.CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: 'confidentialBalanceOf',
      args: [account],
    }),
    publicClient.readContract({
      address: CONTRACTS.CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: 'confidentialBalanceOf',
      args: [account],
    }),
    publicClient.readContract({
      address: CONTRACTS.CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: 'isOperator',
      args: [account, CONTRACTS.ACCUMULATION_VAULT],
    }),
  ]);

  return {
    tbnbFormatted: Number(formatEther(tbnbWei)).toFixed(4),
    usdcMockFormatted: formatUnits(usdcBal, 6),
    hasCUsdcBalance: cUsdcHandle !== ZERO_HANDLE,
    hasCNvdabBalance: cNvdabHandle !== ZERO_HANDLE,
    cUsdcHandle,
    cNvdabHandle,
    isVaultOperatorOnCUsdc: Boolean(isOp),
  };
}

export async function findUserPlans(
  publicClient: PublicClient,
  account: Address,
): Promise<UserPlansState> {
  const nextId = await publicClient.readContract({
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'nextProgramId',
  });

  if (nextId <= 1n) {
    return {
      ownedPlanIds: [],
      latestOwnedPlanId: null,
      ownedPlanAuditors: {},
      auditorPlans: [],
      latestAuditorPlanId: null,
    };
  }

  const total = Number(nextId - 1n);
  const start = Math.max(1, total - 49);
  const ids: number[] = [];
  for (let id = total; id >= start; id -= 1) {
    ids.push(id);
  }

  const metas = await Promise.all(
    ids.map((id) =>
      publicClient
        .readContract({
          address: CONTRACTS.ACCUMULATION_VAULT,
          abi: vaultAbi,
          functionName: 'getProgramMeta',
          args: [BigInt(id)],
        })
        .catch(() => null),
    ),
  );

  const lower = account.toLowerCase();
  const nowSec = Math.floor(Date.now() / 1000);
  const ownedPlanIds: string[] = [];
  const ownedPlanAuditors: Record<string, { auditor: Address; expiresAt: number }> = {};
  const auditorPlans: AuditorSharedPlan[] = [];
  ids.forEach((id, idx) => {
    const meta = metas[idx];
    if (!meta) return;
    if (meta[0].toLowerCase() === lower && meta[5] === true) {
      ownedPlanIds.push(String(id));
      if (meta[1] !== ZERO_ADDRESS && Number(meta[2]) > nowSec) {
        ownedPlanAuditors[String(id)] = {
          auditor: meta[1],
          expiresAt: Number(meta[2]),
        };
      }
    }
    if (
      meta[1] !== ZERO_ADDRESS &&
      meta[1].toLowerCase() === lower &&
      Number(meta[2]) > nowSec
    ) {
      auditorPlans.push({
        programId: String(id),
        owner: meta[0],
        expiresAt: Number(meta[2]),
      });
    }
  });

  return {
    ownedPlanIds,
    latestOwnedPlanId: ownedPlanIds[0] ?? null,
    ownedPlanAuditors,
    auditorPlans,
    latestAuditorPlanId: auditorPlans[0]?.programId ?? null,
  };
}

export async function runOneClickPracticeSetup(
  publicClient: PublicClient,
  walletClient: WalletClient,
  account: Address,
  onStatus: (msg: string) => void,
): Promise<WalletSetupState> {
  const state = await readWalletSetupState(publicClient, account);

  if (!state.hasCUsdcBalance) {
    const rawBal = await publicClient.readContract({
      address: CONTRACTS.USDC_MOCK,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [account],
    });

    if (rawBal < PRACTICE_USDC_WRAP_AMOUNT) {
      onStatus('Step 1 of 4: Claiming $50,000 free practice dollars…');
      const mintHash = await walletClient.writeContract({
        account,
        chain: viemBscTestnet,
        address: CONTRACTS.USDC_MOCK,
        abi: erc20Abi,
        functionName: 'mint',
        args: [account, PRACTICE_USDC_WRAP_AMOUNT],
        gasPrice: LEGACY_GAS_PRICE,
      });
      await publicClient.waitForTransactionReceipt({ hash: mintHash });
    }

    onStatus('Step 2 of 4: Approving the private dollar wrapper…');
    const approveHash = await walletClient.writeContract({
      account,
      chain: viemBscTestnet,
      address: CONTRACTS.USDC_MOCK,
      abi: erc20Abi,
      functionName: 'approve',
      args: [CONTRACTS.CUSDC_MOCK, PRACTICE_USDC_WRAP_AMOUNT],
      gasPrice: LEGACY_GAS_PRICE,
    });
    await publicClient.waitForTransactionReceipt({ hash: approveHash });

    onStatus('Step 3 of 4: Locking $50,000 into private practice dollars (public wrap receipt)…');
    const wrapHash = await walletClient.writeContract({
      account,
      chain: viemBscTestnet,
      address: CONTRACTS.CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: 'wrap',
      args: [account, PRACTICE_USDC_WRAP_AMOUNT],
      gasPrice: LEGACY_GAS_PRICE,
    });
    await publicClient.waitForTransactionReceipt({ hash: wrapHash });
  }

  if (!state.isVaultOperatorOnCUsdc) {
    onStatus('Final step: Allowing the buying vault to move your locked practice dollars…');
    const opHash = await walletClient.writeContract({
      account,
      chain: viemBscTestnet,
      address: CONTRACTS.CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: 'setOperator',
      args: [CONTRACTS.ACCUMULATION_VAULT, FOREVER_UINT48],
      gasPrice: LEGACY_GAS_PRICE,
    });
    await publicClient.waitForTransactionReceipt({ hash: opHash });
  }

  onStatus('Practice dollars and vault permissions are ready.');
  return readWalletSetupState(publicClient, account);
}

export async function launchEncryptedPlan(
  sdk: ZamaSDK,
  publicClient: PublicClient,
  walletClient: WalletClient,
  account: Address,
  params: { targetUsd: string; perClipCapUsd: string; maxDeviationPct: string },
  onStatus: (msg: string) => void,
): Promise<{ programId: string; txHash: Hex; gasUsed: string }> {
  const targetUnits = parseUnits(params.targetUsd, 6);
  const clipCapUnits = parseUnits(params.perClipCapUsd, 6);
  const maxDevBps = BigInt(Math.round(Number(params.maxDeviationPct) * 100));

  onStatus('Locking your target budget, step limit, and price rule inside the browser…');
  const encrypted = await sdk.encrypt({
    values: [
      { value: targetUnits, type: 'euint64' },
      { value: clipCapUnits, type: 'euint64' },
      { value: maxDevBps, type: 'euint64' },
    ],
    contractAddress: CONTRACTS.ACCUMULATION_VAULT,
    userAddress: account,
  });

  onStatus('Sending your locked buying plan to BNB practice network…');
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'createProgram',
    args: [
      encrypted.encryptedValues[0],
      encrypted.encryptedValues[1],
      encrypted.encryptedValues[2],
      encrypted.inputProof,
    ],
    gas: 3_500_000n,
    gasPrice: LEGACY_GAS_PRICE,
  });

  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') {
    throw new Error('Plan creation failed on-chain.');
  }

  const created = parseEventLogs({
    abi: vaultAbi,
    eventName: 'ProgramCreated',
    logs: receipt.logs,
  });
  let programId = created[0]?.args.programId?.toString();
  if (!programId) {
    const nextId = await publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'nextProgramId',
    });
    if (nextId > 1n) {
      programId = (nextId - 1n).toString();
    } else {
      throw new Error(
        'Plan created on-chain, but its Plan ID could not be read. Check your wallet on BscScan.',
      );
    }
  }
  onStatus(`Hidden buying plan #${programId} launched.`);
  return { programId, txHash, gasUsed: receipt.gasUsed.toString() };
}

export async function runEncryptedClip(
  sdk: ZamaSDK,
  publicClient: PublicClient,
  walletClient: WalletClient,
  account: Address,
  programId: string,
  clipUsd: string,
  onStatus: (msg: string) => void,
): Promise<SessionClipReceipt> {
  const cleanedPlanId = programId.trim();
  if (!/^[1-9]\d*$/.test(cleanedPlanId)) {
    throw new Error(
      'Start your own secret plan in Step 2 first before running a private buy.',
    );
  }
  const pid = BigInt(cleanedPlanId);

  onStatus(`Checking Plan #${cleanedPlanId} and vault readiness…`);
  const [meta, isOp, deskReady, feed, maxStalenessRaw] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'getProgramMeta',
      args: [pid],
    }),
    publicClient.readContract({
      address: CONTRACTS.CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: 'isOperator',
      args: [account, CONTRACTS.ACCUMULATION_VAULT],
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'deskInventoryReady',
    }),
    publicClient.readContract({
      address: CONTRACTS.STOCK_PRICE_ORACLE,
      abi: oracleAbi,
      functionName: 'feeds',
      args: [CONTRACTS.CONFIDENTIAL_NVDAB],
    }),
    publicClient.readContract({
      address: CONTRACTS.STOCK_PRICE_ORACLE,
      abi: oracleAbi,
      functionName: 'maxStaleness',
    }),
  ]);

  if (meta[0] === ZERO_ADDRESS) {
    throw new Error(
      `Plan #${cleanedPlanId} does not exist yet. Complete Step 2 (Set Your Secret Buying Plan) first.`,
    );
  }
  if (meta[0].toLowerCase() !== account.toLowerCase()) {
    throw new Error(
      `Plan #${cleanedPlanId} belongs to another wallet (Plan #1 is the public demo plan). Complete Step 2 above to create your own plan first.`,
    );
  }
  if (!meta[5]) {
    throw new Error(`Plan #${cleanedPlanId} is closed. Start a new plan in Step 2.`);
  }
  if (!isOp) {
    throw new Error(
      'Your wallet has not approved the new buying vault yet. Click Step 1 above to approve it.',
    );
  }
  if (!deskReady) {
    throw new Error('The practice seller desk is currently out of inventory.');
  }
  const updatedAt = Number(feed[1]);
  const maxStaleness = Number(maxStalenessRaw);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!feed[3] || updatedAt === 0 || nowSec > updatedAt + maxStaleness) {
    throw new Error('The practice Nvidia price feed needs a refresh before buying.');
  }

  const clipUnits = parseUnits(clipUsd, 6);

  onStatus(`Locking your $${clipUsd} step amount in the browser…`);
  const encrypted = await sdk.encrypt({
    values: [{ value: clipUnits, type: 'euint64' }],
    contractAddress: CONTRACTS.ACCUMULATION_VAULT,
    userAddress: account,
  });

  onStatus(`Sending buying step for Plan #${cleanedPlanId}…`);
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'executeClip',
    args: [pid, encrypted.encryptedValues[0], encrypted.inputProof],
    gas: 5_000_000n,
    gasPrice: LEGACY_GAS_PRICE,
  });

  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') {
    throw new Error('Buying step reverted on-chain.');
  }

  onStatus(`Step confirmed on-chain (${receipt.logs.length} receipt lines).`);
  return {
    id: `${txHash}-${Date.now()}`,
    programId: cleanedPlanId,
    clipUsd,
    gasUsed: receipt.gasUsed.toLocaleString('en-US'),
    logCount: receipt.logs.length,
    blockNumber: receipt.blockNumber.toString(),
    txHash,
  };
}

export async function unlockPrivateState(
  sdk: ZamaSDK,
  publicClient: PublicClient,
  account: Address,
  programId: string,
  onStatus: (msg: string) => void,
): Promise<UnlockedPrivateState> {
  onStatus('Requesting wallet permission signature to unlock your private numbers…');
  await sdk.permits.grantPermit([
    CONTRACTS.ACCUMULATION_VAULT,
    CONTRACTS.CUSDC_MOCK,
    CONTRACTS.CONFIDENTIAL_NVDAB,
  ]);

  const cleanedPlanId = programId.trim();
  const hasPlanId = /^[1-9]\d*$/.test(cleanedPlanId);
  const pid = hasPlanId ? BigInt(cleanedPlanId) : null;

  const [cUsdcHandle, cNvdabHandle, meta, handles] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: 'confidentialBalanceOf',
      args: [account],
    }),
    publicClient.readContract({
      address: CONTRACTS.CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: 'confidentialBalanceOf',
      args: [account],
    }),
    pid !== null
      ? publicClient
          .readContract({
            address: CONTRACTS.ACCUMULATION_VAULT,
            abi: vaultAbi,
            functionName: 'getProgramMeta',
            args: [pid],
          })
          .catch(() => null)
      : Promise.resolve(null),
    pid !== null
      ? publicClient
          .readContract({
            address: CONTRACTS.ACCUMULATION_VAULT,
            abi: vaultAbi,
            functionName: 'getProgramHandles',
            args: [pid],
          })
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const inputs: Array<{ encryptedValue: Hex; contractAddress: Address }> = [];
  if (cUsdcHandle !== ZERO_HANDLE) {
    inputs.push({ encryptedValue: cUsdcHandle, contractAddress: CONTRACTS.CUSDC_MOCK });
  }
  if (cNvdabHandle !== ZERO_HANDLE) {
    inputs.push({ encryptedValue: cNvdabHandle, contractAddress: CONTRACTS.CONFIDENTIAL_NVDAB });
  }

  const lower = account.toLowerCase();
  const isOwnerOrAuditor =
    meta !== null &&
    (meta[0].toLowerCase() === lower ||
      (meta[1] !== ZERO_ADDRESS &&
        meta[1].toLowerCase() === lower &&
        Number(meta[2]) > Math.floor(Date.now() / 1000)));

  if (isOwnerOrAuditor && handles) {
    inputs.push(
      { encryptedValue: handles[0], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
      { encryptedValue: handles[1], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
      { encryptedValue: handles[2], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
      { encryptedValue: handles[3], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
      { encryptedValue: handles[4], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
      { encryptedValue: handles[5], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
      { encryptedValue: handles[6], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
    );
  }

  onStatus('Asking Zama’s live unlock server to decrypt your allowed balances…');
  const cleared =
    inputs.length > 0
      ? await decryptWithClockSkewRetry(
          () => sdk.decryption.decryptValues(inputs),
          onStatus,
        )
      : ({} as Record<Hex, bigint | boolean | string>);

  const cUsdcVal = cUsdcHandle !== ZERO_HANDLE ? BigInt(cleared[cUsdcHandle] ?? 0) : 0n;
  const cNvdabVal = cNvdabHandle !== ZERO_HANDLE ? BigInt(cleared[cNvdabHandle] ?? 0) : 0n;

  let planReadout: UnlockedPrivateState['planReadout'] = null;
  let planNote: string | null = null;

  if (isOwnerOrAuditor && handles && pid !== null && meta !== null) {
    const filledRaw = cleared[handles[6]];
    const role: 'owner' | 'auditor' =
      meta[0].toLowerCase() === lower ? 'owner' : 'auditor';
    planReadout = {
      programId: pid.toString(),
      role,
      targetBudgetFormatted: formatUnits(BigInt(cleared[handles[0]] ?? 0), 6),
      perClipCapFormatted: formatUnits(BigInt(cleared[handles[1]] ?? 0), 6),
      maxDeviationPctFormatted: (Number(cleared[handles[2]] ?? 0) / 100).toFixed(2),
      reportedSpendFormatted: formatUnits(BigInt(cleared[handles[3]] ?? 0), 6),
      lastClipUsdcFormatted: formatUnits(BigInt(cleared[handles[4]] ?? 0), 6),
      lastClipSharesFormatted: formatUnits(BigInt(cleared[handles[5]] ?? 0), 6),
      lastClipFilled: filledRaw === true || filledRaw === 1n,
    };
  } else if (pid === null) {
    planNote = 'Start a secret plan in Step 2 to track plan progress here.';
  } else if (meta) {
    const wasExpiredAuditor =
      meta[1].toLowerCase() === lower &&
      Number(meta[2]) <= Math.floor(Date.now() / 1000);
    planNote = wasExpiredAuditor
      ? `Your temporary auditor pass for Plan #${pid.toString()} has expired.`
      : `This wallet is not the owner or active auditor of Plan #${pid.toString()} (access may have been canceled or expired).`;
  }

  onStatus('Private numbers unlocked.');
  return {
    cUsdcFormatted: formatUnits(cUsdcVal, 6),
    cNvdabFormatted: formatUnits(cNvdabVal, 6),
    planReadout,
    planNote,
  };
}

export async function grantAuditorPass(
  publicClient: PublicClient,
  walletClient: WalletClient,
  account: Address,
  programId: string,
  auditorAddress: Address,
  durationSeconds: number,
  onStatus: (msg: string) => void,
): Promise<Hex> {
  const cleanedPlanId = programId.trim();
  if (!/^[1-9]\d*$/.test(cleanedPlanId)) {
    throw new Error('Create your own plan in Step 2 before managing auditor access.');
  }
  if (auditorAddress.toLowerCase() === account.toLowerCase()) {
    throw new Error(
      'You cannot add your own wallet as the auditor. Paste a different wallet address.',
    );
  }
  const pid = BigInt(cleanedPlanId);
  onStatus(`Checking Plan #${cleanedPlanId} ownership…`);
  const [meta, latestBlock] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'getProgramMeta',
      args: [pid],
    }),
    publicClient.getBlock(),
  ]);

  if (meta[0] === ZERO_ADDRESS) {
    throw new Error(`Plan #${cleanedPlanId} does not exist.`);
  }
  if (meta[0].toLowerCase() !== account.toLowerCase()) {
    throw new Error(
      `Only the owner of Plan #${cleanedPlanId} can add an auditor. Switch back to the owner wallet.`,
    );
  }

  const nowSec = Math.max(Number(latestBlock.timestamp), Math.floor(Date.now() / 1000));
  const expiresAt = BigInt(nowSec + durationSeconds);
  onStatus(`Opening wallet to grant timed pass for Plan #${cleanedPlanId}…`);
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'grantAuditor',
    args: [pid, auditorAddress, expiresAt],
    gas: 1_000_000n,
    gasPrice: LEGACY_GAS_PRICE,
  });
  onStatus('Waiting for BNB practice network confirmation…');
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error('Auditor grant reverted on-chain.');
  onStatus('Auditor Pass granted.');
  return txHash;
}

export async function revokeAuditorPass(
  publicClient: PublicClient,
  walletClient: WalletClient,
  account: Address,
  programId: string,
  onStatus: (msg: string) => void,
): Promise<Hex> {
  const cleanedPlanId = programId.trim();
  if (!/^[1-9]\d*$/.test(cleanedPlanId)) {
    throw new Error('Create your own plan in Step 2 before managing auditor access.');
  }
  const pid = BigInt(cleanedPlanId);
  onStatus(`Checking Plan #${cleanedPlanId} ownership…`);
  const meta = await publicClient.readContract({
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'getProgramMeta',
    args: [pid],
  });
  if (meta[0] === ZERO_ADDRESS) {
    throw new Error(`Plan #${cleanedPlanId} does not exist.`);
  }
  if (meta[0].toLowerCase() !== account.toLowerCase()) {
    throw new Error(
      `Only the owner of Plan #${cleanedPlanId} can cancel auditor access. Switch back to the owner wallet.`,
    );
  }
  onStatus(`Revoking Auditor Pass and rotating all 7 plan codes on Plan #${cleanedPlanId}…`);
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'revokeAuditor',
    args: [pid],
    gas: 2_000_000n,
    gasPrice: LEGACY_GAS_PRICE,
  });
  onStatus('Waiting for BNB practice network confirmation…');
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error('Auditor revocation reverted.');
  onStatus('Auditor revoked and all 7 plan codes rotated.');
  return txHash;
}

export async function testLiveAclCheck(
  sdk: ZamaSDK,
  publicClient: PublicClient,
  programId: string,
  onStatus: (msg: string) => void,
): Promise<AclProbeResult> {
  const pid = BigInt(programId || '1');
  onStatus(`Checking live unlock permission for Plan #${pid.toString()}…`);
  await sdk.permits.grantPermit([CONTRACTS.ACCUMULATION_VAULT]);
  const handles = await publicClient.readContract({
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'getProgramHandles',
    args: [pid],
  });

  try {
    const out = await decryptWithClockSkewRetry(
      () =>
        sdk.decryption.decryptValues([
          { encryptedValue: handles[3], contractAddress: CONTRACTS.ACCUMULATION_VAULT },
        ]),
      onStatus,
    );
    const clearUsd = formatUnits(BigInt(out[handles[3]] ?? 0), 6);
    onStatus('Live access check: Allowed.');
    return { allowed: true, programId: pid.toString(), clearUsd };
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'Error';
    const errorCode =
      typeof err === 'object' && err && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : null;
    const message = err instanceof Error ? err.message : String(err);
    onStatus('Live access check: Blocked by on-chain permission rules.');
    return {
      allowed: false,
      programId: pid.toString(),
      errorName,
      errorCode,
      message,
    };
  }
}

export interface LiveVerifiedReceipt {
  label: string;
  txHash: Hex;
  status: 'success' | 'reverted';
  gasUsed: string;
  gasUsedRaw: bigint;
  logCount: number;
  blockNumber: string;
}

export interface LiveReceiptVerification {
  checkedAtIso: string;
  latestBlock: string;
  latencyMs: number;
  allMatched: boolean;
  step2VsStep3GasDiff: string;
  allLogCountsEqual: boolean;
  receipts: LiveVerifiedReceipt[];
}

export interface LivePlanCiphertextView {
  programId: string;
  owner: Address;
  auditor: Address;
  auditorExpiresAt: number;
  anchorPriceFormatted: string;
  clipSeq: number;
  active: boolean;
  handles: Array<{
    key: string;
    label: string;
    handle: Hex;
  }>;
}

export const MAX_SAFE_BUDGET_USD = 100_000_000;

export function validatePlanInputs(params: {
  targetUsd: string;
  perClipCapUsd: string;
  maxDeviationPct: string;
}): string | null {
  const t = Number(params.targetUsd);
  const c = Number(params.perClipCapUsd);
  const d = Number(params.maxDeviationPct);
  if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(c) || c <= 0) {
    return 'Enter positive dollar amounts for both total budget and max per buy.';
  }
  if (t > MAX_SAFE_BUDGET_USD) {
    return 'Total hidden budget cannot exceed $100,000,000 (contract safety limit).';
  }
  if (c > t) {
    return 'Max per buy cannot be higher than your total hidden budget.';
  }
  if (!Number.isFinite(d) || d < 0 || d > 50) {
    return 'Enter a price rise limit between 0% and 50%.';
  }
  return null;
}

export async function verifyProofReceiptsLive(
  publicClient: PublicClient,
): Promise<LiveReceiptVerification> {
  const start = Date.now();
  const targets: Array<{ label: string; txHash: Hex }> = [
    ...VERIFIED_LIVE_EVIDENCE.clips.map((c) => ({
      label: `Plan #1 · ${c.label}`,
      txHash: c.txHash as Hex,
    })),
    {
      label: `Plan #${VERIFIED_LIVE_EVIDENCE.priceDriftProof.programId} · Price Guard (+3%)`,
      txHash: VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash as Hex,
    },
  ];

  const [latestBlock, rawReceipts] = await Promise.all([
    publicClient.getBlockNumber(),
    Promise.all(targets.map((t) => publicClient.getTransactionReceipt({ hash: t.txHash }))),
  ]);

  const receipts: LiveVerifiedReceipt[] = targets.map((t, idx) => {
    const r = rawReceipts[idx];
    return {
      label: t.label,
      txHash: t.txHash,
      status: r.status === 'success' ? 'success' : 'reverted',
      gasUsed: r.gasUsed.toLocaleString('en-US'),
      gasUsedRaw: r.gasUsed,
      logCount: r.logs.length,
      blockNumber: r.blockNumber.toString(),
    };
  });

  const step2Gas = receipts[1]?.gasUsedRaw ?? 0n;
  const step3Gas = receipts[2]?.gasUsedRaw ?? 0n;
  const diff = step2Gas >= step3Gas ? step2Gas - step3Gas : step3Gas - step2Gas;
  const firstLogs = receipts[0]?.logCount ?? 0;
  const allLogCountsEqual = receipts.every((r) => r.logCount === firstLogs && firstLogs > 0);
  const allMatched =
    receipts.every((r) => r.status === 'success') && diff === 0n && allLogCountsEqual;

  return {
    checkedAtIso: new Date().toISOString(),
    latestBlock: latestBlock.toString(),
    latencyMs: Date.now() - start,
    allMatched,
    step2VsStep3GasDiff: diff.toString(),
    allLogCountsEqual,
    receipts,
  };
}

export async function inspectPlanLiveOnChain(
  publicClient: PublicClient,
  programId: string,
): Promise<LivePlanCiphertextView> {
  const cleaned = programId.trim();
  if (!/^[1-9]\d*$/.test(cleaned)) {
    throw new Error('Enter a valid Plan ID (1, 2, 3…).');
  }
  const pid = BigInt(cleaned);
  const [meta, handles] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'getProgramMeta',
      args: [pid],
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'getProgramHandles',
      args: [pid],
    }),
  ]);

  if (meta[0] === ZERO_ADDRESS) {
    throw new Error(`Plan #${cleaned} does not exist on Chain 97 yet.`);
  }

  return {
    programId: cleaned,
    owner: meta[0],
    auditor: meta[1],
    auditorExpiresAt: Number(meta[2]),
    anchorPriceFormatted: formatUnits(meta[3], 6),
    clipSeq: Number(meta[4]),
    active: Boolean(meta[5]),
    handles: [
      { key: 'targetBudget', label: 'Total hidden budget', handle: handles[0] },
      { key: 'perClipCap', label: 'Max per buying step', handle: handles[1] },
      { key: 'maxDeviationBps', label: 'Max price rise allowed', handle: handles[2] },
      { key: 'reportedSpend', label: 'Running spent total', handle: handles[3] },
      { key: 'lastClipUsdc', label: 'Latest step dollars', handle: handles[4] },
      { key: 'lastClipShares', label: 'Latest step shares', handle: handles[5] },
      { key: 'lastClipFilled', label: 'Latest buy vs. skip', handle: handles[6] },
    ],
  };
}
