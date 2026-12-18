import { TOKEN_REGISTRY } from '../../shared/registry.js';
import type {
  AdapterHealthItem,
  AdapterHealthResponse,
  ChainBreakdown,
  DataSourceStatus,
  IssuerBreakdown,
  OverviewResponse,
  TokenMetrics,
  TokenRegistryEntry,
  UnderlyingGroup,
} from '../../shared/types.js';
import { checkDexScreenerHealth, fetchDexScreenerPairs } from '../adapters/dexScreener.js';
import { checkEvmRpcHealth, EVM_RPC_URLS, fetchEvmTotalSupply } from '../adapters/evmRpc.js';
import { checkSolanaRpcHealth, fetchSolanaTokenSupply, SOLANA_RPC_URL } from '../adapters/solanaRpc.js';
import { FALLBACK_SNAPSHOT } from '../data/fallbackSnapshot.js';
import { classifyActivityRegime } from './metrics.js';

const CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedOverview {
  data: OverviewResponse;
  expiresAt: number;
}

let cache: CachedOverview | null = null;
let inFlightRefresh: Promise<OverviewResponse> | null = null;

async function enrichToken(entry: TokenRegistryEntry): Promise<TokenMetrics> {
  const snap = FALLBACK_SNAPSHOT[entry.id];

  const [liveSupply, liveMarket] = await Promise.all([
    entry.chainId === 'solana'
      ? fetchSolanaTokenSupply(entry.address)
      : fetchEvmTotalSupply(entry.chainId, entry.address, entry.decimals),
    fetchDexScreenerPairs(entry.dexScreenerChain, entry.address),
  ]);

  const supplySource: 'rpc' | 'snapshot' = liveSupply !== null ? 'rpc' : 'snapshot';
  const marketSource: 'dexscreener' | 'snapshot' = liveMarket !== null ? 'dexscreener' : 'snapshot';

  const totalSupply = liveSupply ?? snap?.totalSupply ?? 0;
  const priceUsd =
    liveMarket && liveMarket.priceUsd > 0 ? liveMarket.priceUsd : snap?.priceUsd ?? 0;
  const volume24hUsd = liveMarket ? liveMarket.volume24hUsd : snap?.volume24hUsd ?? 0;
  const liquidityUsd = liveMarket ? liveMarket.liquidityUsd : snap?.liquidityUsd ?? 0;
  const txns24h = liveMarket ? liveMarket.txns24h : snap?.txns24h ?? { buys: 0, sells: 0 };
  const pools = liveMarket ? liveMarket.pools : snap?.pools ?? [];

  let dataSource: DataSourceStatus = 'snapshot';
  if (supplySource === 'rpc' && marketSource === 'dexscreener') {
    dataSource = 'live';
  } else if (supplySource === 'rpc' || marketSource === 'dexscreener') {
    dataSource = 'partial';
  }

  const issuedValueUsd = totalSupply * priceUsd;
  const classified = classifyActivityRegime({
    symbol: entry.symbol,
    chainName: entry.chainName,
    issuedValueUsd,
    volume24hUsd,
    liquidityUsd,
    pools,
    transferModel: entry.transferModel,
  });

  return {
    ...entry,
    totalSupply,
    priceUsd,
    issuedValueUsd,
    volume24hUsd,
    liquidityUsd,
    txns24h,
    ...classified,
    pools,
    dataSource,
    supplySource,
    marketSource,
    lastUpdated: new Date().toISOString(),
  };
}

function buildOverview(tokens: TokenMetrics[], cacheHit: boolean): OverviewResponse {
  const totalIssuedValueUsd = tokens.reduce((s, t) => s + t.issuedValueUsd, 0);
  const totalVolume24hUsd = tokens.reduce((s, t) => s + t.volume24hUsd, 0);
  const totalLiquidityUsd = tokens.reduce((s, t) => s + t.liquidityUsd, 0);

  const dormantSupplyValueUsd = tokens
    .filter((t) => t.turnoverRatio < 0.005 || t.liquidityUsd < 10000)
    .reduce((s, t) => s + t.issuedValueUsd, 0);

  const uniqueUnderlyings = new Set(tokens.map((t) => t.underlyingTicker)).size;
  const activeChains = new Set(tokens.map((t) => t.chainId)).size;

  // Chain breakdown
  const chainMap = new Map<string, ChainBreakdown>();
  for (const t of tokens) {
    const existing = chainMap.get(t.chainId);
    if (existing) {
      existing.tokenCount += 1;
      existing.issuedValueUsd += t.issuedValueUsd;
      existing.volume24hUsd += t.volume24hUsd;
      existing.liquidityUsd += t.liquidityUsd;
    } else {
      chainMap.set(t.chainId, {
        chainId: t.chainId,
        chainName: t.chainName,
        tokenCount: 1,
        issuedValueUsd: t.issuedValueUsd,
        volume24hUsd: t.volume24hUsd,
        liquidityUsd: t.liquidityUsd,
        supplySharePct: 0,
        volumeSharePct: 0,
      });
    }
  }
  const byChain = Array.from(chainMap.values())
    .map((c) => ({
      ...c,
      supplySharePct:
        totalIssuedValueUsd > 0 ? (c.issuedValueUsd / totalIssuedValueUsd) * 100 : 0,
      volumeSharePct:
        totalVolume24hUsd > 0 ? (c.volume24hUsd / totalVolume24hUsd) * 100 : 0,
    }))
    .sort((a, b) => b.issuedValueUsd - a.issuedValueUsd);

  // Issuer breakdown
  const issuerMap = new Map<string, IssuerBreakdown>();
  for (const t of tokens) {
    const existing = issuerMap.get(t.issuerId);
    if (existing) {
      existing.tokenCount += 1;
      existing.issuedValueUsd += t.issuedValueUsd;
      existing.volume24hUsd += t.volume24hUsd;
      existing.liquidityUsd += t.liquidityUsd;
    } else {
      issuerMap.set(t.issuerId, {
        issuerId: t.issuerId,
        issuerName: t.issuerName,
        transferModel: t.transferModel,
        tokenCount: 1,
        issuedValueUsd: t.issuedValueUsd,
        volume24hUsd: t.volume24hUsd,
        liquidityUsd: t.liquidityUsd,
        supplySharePct: 0,
        volumeSharePct: 0,
      });
    }
  }
  const byIssuer = Array.from(issuerMap.values())
    .map((i) => ({
      ...i,
      supplySharePct:
        totalIssuedValueUsd > 0 ? (i.issuedValueUsd / totalIssuedValueUsd) * 100 : 0,
      volumeSharePct:
        totalVolume24hUsd > 0 ? (i.volume24hUsd / totalVolume24hUsd) * 100 : 0,
    }))
    .sort((a, b) => b.issuedValueUsd - a.issuedValueUsd);

  // Underlying comparison groups
  const underlyingMap = new Map<string, UnderlyingGroup>();
  for (const t of tokens) {
    const existing = underlyingMap.get(t.underlyingTicker);
    if (existing) {
      existing.totalIssuedValueUsd += t.issuedValueUsd;
      existing.totalVolume24hUsd += t.volume24hUsd;
      existing.totalLiquidityUsd += t.liquidityUsd;
      existing.deployments.push(t);
    } else {
      underlyingMap.set(t.underlyingTicker, {
        underlyingTicker: t.underlyingTicker,
        underlyingName: t.underlyingName,
        assetClass: t.assetClass,
        totalIssuedValueUsd: t.issuedValueUsd,
        totalVolume24hUsd: t.volume24hUsd,
        totalLiquidityUsd: t.liquidityUsd,
        turnoverRatio: 0,
        deployments: [t],
      });
    }
  }
  const byUnderlying = Array.from(underlyingMap.values())
    .map((g) => ({
      ...g,
      turnoverRatio:
        g.totalIssuedValueUsd > 0 ? g.totalVolume24hUsd / g.totalIssuedValueUsd : 0,
      deployments: [...g.deployments].sort((a, b) => b.issuedValueUsd - a.issuedValueUsd),
    }))
    .sort((a, b) => b.totalIssuedValueUsd - a.totalIssuedValueUsd);

  const liveCount = tokens.filter((t) => t.dataSource === 'live').length;
  const partialCount = tokens.filter((t) => t.dataSource === 'partial').length;
  const snapshotCount = tokens.filter((t) => t.dataSource === 'snapshot').length;

  return {
    summary: {
      totalDeployments: tokens.length,
      uniqueUnderlyings,
      activeChains,
      totalIssuedValueUsd,
      totalVolume24hUsd,
      totalLiquidityUsd,
      aggregateTurnoverPct:
        totalIssuedValueUsd > 0 ? (totalVolume24hUsd / totalIssuedValueUsd) * 100 : 0,
      aggregateDepthPct:
        totalIssuedValueUsd > 0 ? (totalLiquidityUsd / totalIssuedValueUsd) * 100 : 0,
      dormantSupplySharePct:
        totalIssuedValueUsd > 0
          ? (dormantSupplyValueUsd / totalIssuedValueUsd) * 100
          : 0,
      dormantSupplyValueUsd,
      liveCount,
      partialCount,
      snapshotCount,
    },
    tokens: [...tokens].sort((a, b) => b.issuedValueUsd - a.issuedValueUsd),
    byChain,
    byIssuer,
    byUnderlying,
    lastUpdated: new Date().toISOString(),
    cacheHit,
  };
}

export async function getOverview(forceRefresh = false): Promise<OverviewResponse> {
  if (!forceRefresh && cache && Date.now() < cache.expiresAt) {
    return { ...cache.data, cacheHit: true };
  }

  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    const settled = await Promise.allSettled(TOKEN_REGISTRY.map(enrichToken));
    const tokens: TokenMetrics[] = [];
    for (let i = 0; i < settled.length; i += 1) {
      const result = settled[i];
      if (result.status === 'fulfilled') {
        tokens.push(result.value);
      }
    }

    const overview = buildOverview(tokens, false);
    cache = {
      data: overview,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    return overview;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

export async function getAdapterHealth(): Promise<AdapterHealthResponse> {
  const [dex, solana, eth, arb, base, gnosis] = await Promise.all([
    checkDexScreenerHealth(),
    checkSolanaRpcHealth(),
    checkEvmRpcHealth('ethereum'),
    checkEvmRpcHealth('arbitrum'),
    checkEvmRpcHealth('base'),
    checkEvmRpcHealth('gnosis'),
  ]);

  const adapters: AdapterHealthItem[] = [
    {
      id: 'dexscreener',
      name: 'DexScreener Pairs API',
      kind: 'dex-api',
      endpoint: 'https://api.dexscreener.com/token-pairs/v1',
      status: dex.ok ? 'ok' : 'unavailable',
      latencyMs: dex.latencyMs,
      detail: dex.detail,
    },
    {
      id: 'solana',
      name: 'Solana Mainnet RPC',
      kind: 'solana-rpc',
      endpoint: SOLANA_RPC_URL,
      status: solana.ok ? 'ok' : 'unavailable',
      latencyMs: solana.latencyMs,
      detail: solana.detail,
    },
    {
      id: 'ethereum',
      name: 'Ethereum Mainnet RPC',
      kind: 'evm-rpc',
      endpoint: EVM_RPC_URLS.ethereum ?? '',
      status: eth.ok ? 'ok' : 'unavailable',
      latencyMs: eth.latencyMs,
      detail: eth.detail,
    },
    {
      id: 'arbitrum',
      name: 'Arbitrum One RPC',
      kind: 'evm-rpc',
      endpoint: EVM_RPC_URLS.arbitrum ?? '',
      status: arb.ok ? 'ok' : 'unavailable',
      latencyMs: arb.latencyMs,
      detail: arb.detail,
    },
    {
      id: 'base',
      name: 'Base Mainnet RPC',
      kind: 'evm-rpc',
      endpoint: EVM_RPC_URLS.base ?? '',
      status: base.ok ? 'ok' : 'unavailable',
      latencyMs: base.latencyMs,
      detail: base.detail,
    },
    {
      id: 'gnosis',
      name: 'Gnosis Chain RPC',
      kind: 'evm-rpc',
      endpoint: EVM_RPC_URLS.gnosis ?? '',
      status: gnosis.ok ? 'ok' : 'unavailable',
      latencyMs: gnosis.latencyMs,
      detail: gnosis.detail,
    },
  ];

  const allOk = adapters.every((a) => a.status === 'ok');

  return {
    overall: allOk ? 'healthy' : 'degraded',
    checkedAt: new Date().toISOString(),
    adapters,
  };
}
