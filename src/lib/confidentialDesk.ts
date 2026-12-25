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
  ACCUMULATION_VAULT: '0x97550E8418E12460FD6d6d518735eD5Fae207440' as Address,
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
]);

export const vaultAbi = parseAbi([
  'event ProgramCreated(uint256 indexed programId, address indexed owner, uint64 anchorPrice6)',
  'event ClipProcessed(uint256 indexed programId, address indexed owner, uint64 indexed clipSeq, uint64 oraclePrice6)',
  'function nextProgramId() view returns (uint256)',
  'function createProgram(bytes32 encTargetBudget, bytes32 encPerClipCap, bytes32 encMaxDeviationBps, bytes inputProof) returns (uint256 programId)',
  'function executeClip(uint256 programId, bytes32 encClipUsdc, bytes inputProof)',
  'function grantAuditor(uint256 programId, address auditor, uint64 expiresAt)',
  'function revokeAuditor(uint256 programId)',
  'function closeProgram(uint256 programId)',
  'function getProgramMeta(uint256 programId) view returns (address owner, address auditor, uint64 auditorExpiresAt, uint64 anchorPrice6, uint64 clipSeq, bool active)',
  'function getProgramHandles(uint256 programId) view returns (bytes32 targetBudget, bytes32 perClipCap, bytes32 maxDeviationBps, bytes32 reportedSpend, bytes32 lastClipUsdc, bytes32 lastClipShares, bytes32 lastClipFilled)',
]);

export const VERIFIED_LIVE_EVIDENCE = {
  verifiedAt: '2026-12-25T17:39:14.743Z',
  oraclePriceFormatted: '141.38',
  buyerAddress: '0xBaD325Ab629314358Ee25A82578B5DA63c099A9D',
  deskAddress: CONTRACTS.DESK_SELLER_ADDRESS,
  createProgramTx: '0x7c8c261bcc7e9666f1cf820625990a87020d1c73b0f1632e786a8f344ac5e774',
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
      name: 'ConfidentialAccumulationProgram',
      address: CONTRACTS.ACCUMULATION_VAULT,
      jobId: 'ddc62528-0cd3-4fcc-a99d-89e7644164eb',
      status: 'exact_match',
    },
  ],
  clips: [
    {
      step: 1,
      label: 'Step 1 ($10,000)',
      hiddenOutcome: 'Bought shares',
      outcomeTone: 'fill' as const,
      gasUsed: '1,731,385',
      logCount: 72,
      txHash: '0x5f3fe946d96557962ffca1cd3282d10e38a4d4cd1fa424c984340d1819fa8677',
      blockNumber: '150576399',
    },
    {
      step: 2,
      label: 'Step 2 ($10,000)',
      hiddenOutcome: 'Bought shares ($20K / $25K)',
      outcomeTone: 'fill' as const,
      gasUsed: '1,733,397',
      logCount: 72,
      txHash: '0x3332e576eb0191f9ae5347dac0a090571418df84d3c8972824520ec83fd21943',
      blockNumber: '150576422',
    },
    {
      step: 3,
      label: 'Step 3 ($10,000)',
      hiddenOutcome: 'Silent zero-fill (over $25K cap)',
      outcomeTone: 'skip' as const,
      gasUsed: '1,733,409',
      logCount: 72,
      txHash: '0xc8157d097efd46f772a413cad8a158fc3ba4ee2391c0960783f21d4e696b2091',
      blockNumber: '150576444',
    },
  ],
  decryptedSummary: {
    targetBudget: '$25,000',
    perClipCap: '$15,000',
    maxDrift: '2.00%',
    reportedSpend: '$20,000',
    lastClipUsdc: '$0',
    lastClipShares: '0',
    lastClipFilled: 'No (silent skip)',
    buyerCUsdc: '$80,000',
    buyerCNvdab: '1,141.462724',
  },
  strangerRefusal: {
    address: '0xe639a8e17d4B2a490d11247036cE4FeDB7d28bf8',
    errorName: 'NotEntitledError',
    errorCode: 'NOT_ENTITLED',
  },
  threeWalletAclProof: {
    verifiedAt: '2026-12-25T18:28:06.848Z',
    auditorAddress: '0x3D8B2EDCA093906618a03E311222e9b70A119FE6',
    strangerAddress: '0xf476681D0F1d1ab1fca502A44441ACC5738f35AA',
    grantAuditorTx: '0xadfe1d74224cbe302ea8922d22f14d4a5dc06e2ada8eb774522033b206dcd542',
    grantAuditorBlock: '150582433',
    revokeAuditorTx: '0x2e12fd4179552cc01e382e6ba416e431390d84d695237d5900a36f5d96bb6fc5',
    revokeAuditorBlock: '150582984',
    rotatedHandleCount: 7,
    permittedCount: 6,
    permittedTotal: 6,
    refusedCount: 6,
    refusedTotal: 6,
  },
  foundry: {
    passed: 12,
    failed: 0,
    globalLimit: 20_000_000,
    depthLimit: 5_000_000,
    hcu: [
      { action: 'Create buying plan', global: 2_033_288, depth: 381_032 },
      { action: 'Buying step (filled)', global: 5_124_352, depth: 3_148_064 },
      { action: 'Buying step (silent skip)', global: 5_124_352, depth: 3_148_064 },
      { action: 'Revoke auditor & rotate codes', global: 820_032, depth: 133_000 },
    ],
  },
} as const;

export interface LiveChainSnapshot {
  oraclePriceFormatted: string;
  oracleUpdatedAt: number;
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

export interface UnlockedPrivateState {
  cUsdcFormatted: string;
  cNvdabFormatted: string;
  planReadout: {
    programId: string;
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
  const [priceTuple, nextId, deskOperatorTuple, meta, handles] = await Promise.all([
    publicClient.readContract({
      address: CONTRACTS.STOCK_PRICE_ORACLE,
      abi: oracleAbi,
      functionName: 'getPrice',
      args: [CONTRACTS.CONFIDENTIAL_NVDAB],
    }),
    publicClient.readContract({
      address: CONTRACTS.ACCUMULATION_VAULT,
      abi: vaultAbi,
      functionName: 'nextProgramId',
    }),
    publicClient.readContract({
      address: CONTRACTS.CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: 'isOperator',
      args: [CONTRACTS.DESK_SELLER_ADDRESS, CONTRACTS.ACCUMULATION_VAULT],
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

  return {
    oraclePriceFormatted: formatUnits(priceTuple[0], 6),
    oracleUpdatedAt: Number(priceTuple[1]),
    totalPlans: Math.max(0, Number(nextId) - 1),
    deskOperatorReady: Boolean(deskOperatorTuple[0]),
    plan1Owner: meta[0],
    plan1Auditor: meta[1],
    plan1AuditorExpiresAt: Number(meta[2]),
    plan1ClipCount: Math.max(0, Number(meta[4]) - 1),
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
  const programId = created[0]?.args.programId?.toString() ?? '1';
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
  const clipUnits = parseUnits(clipUsd, 6);

  onStatus(`Locking your $${clipUsd} step amount in the browser…`);
  const encrypted = await sdk.encrypt({
    values: [{ value: clipUnits, type: 'euint64' }],
    contractAddress: CONTRACTS.ACCUMULATION_VAULT,
    userAddress: account,
  });

  onStatus(`Sending buying step for Plan #${programId}…`);
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'executeClip',
    args: [BigInt(programId), encrypted.encryptedValues[0], encrypted.inputProof],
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
    programId,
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

  const pid = BigInt(programId || '1');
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
    publicClient
      .readContract({
        address: CONTRACTS.ACCUMULATION_VAULT,
        abi: vaultAbi,
        functionName: 'getProgramMeta',
        args: [pid],
      })
      .catch(() => null),
    publicClient
      .readContract({
        address: CONTRACTS.ACCUMULATION_VAULT,
        abi: vaultAbi,
        functionName: 'getProgramHandles',
        args: [pid],
      })
      .catch(() => null),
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

  if (isOwnerOrAuditor && handles) {
    const filledRaw = cleared[handles[6]];
    planReadout = {
      programId: pid.toString(),
      targetBudgetFormatted: formatUnits(BigInt(cleared[handles[0]] ?? 0), 6),
      perClipCapFormatted: formatUnits(BigInt(cleared[handles[1]] ?? 0), 6),
      maxDeviationPctFormatted: (Number(cleared[handles[2]] ?? 0) / 100).toFixed(2),
      reportedSpendFormatted: formatUnits(BigInt(cleared[handles[3]] ?? 0), 6),
      lastClipUsdcFormatted: formatUnits(BigInt(cleared[handles[4]] ?? 0), 6),
      lastClipSharesFormatted: formatUnits(BigInt(cleared[handles[5]] ?? 0), 6),
      lastClipFilled: filledRaw === true || filledRaw === 1n,
    };
  } else if (meta) {
    planNote = `Connected wallet is not the owner or active auditor of Plan #${pid.toString()}, so only your own balances were unlocked.`;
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
  const expiresAt = BigInt(Math.floor(Date.now() / 1000) + durationSeconds);
  onStatus(`Granting time-limited Auditor Pass for Plan #${programId}…`);
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'grantAuditor',
    args: [BigInt(programId), auditorAddress, expiresAt],
    gasPrice: LEGACY_GAS_PRICE,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error('Auditor grant reverted.');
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
  onStatus(`Revoking Auditor Pass and rotating all 7 plan codes on Plan #${programId}…`);
  const txHash = await walletClient.writeContract({
    account,
    chain: viemBscTestnet,
    address: CONTRACTS.ACCUMULATION_VAULT,
    abi: vaultAbi,
    functionName: 'revokeAuditor',
    args: [BigInt(programId)],
    gas: 2_000_000n,
    gasPrice: LEGACY_GAS_PRICE,
  });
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
