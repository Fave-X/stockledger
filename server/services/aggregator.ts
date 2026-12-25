import { TOKEN_REGISTRY } from '../../shared/registry.js';
import type {
  AdapterHealthItem,
  AdapterHealthResponse,
  ChainBreakdown,
  ChainId,
  DataSourceStatus,
  IssuerBreakdown,
  OverviewResponse,
  TokenMetrics,
  TokenRegistryEntry,
  UnderlyingGroup,
} from '../../shared/types.js';
import { checkDexScreenerHealth, fetchDexScreenerBatch } from '../adapters/dexScreener.js';
import { checkEvmRpcHealth, EVM_RPC_URLS, fetchEvmSuppliesBatch } from '../adapters/evmRpc.js';
import {
  checkSolanaRpcHealth,
  fetchSolanaSuppliesBatch,
  SOLANA_RPC_URL,
} from '../adapters/solanaRpc.js';
import {
  checkTradFiQuotesHealth,
  fetchTradFiQuotesBatch,
  TRADFI_QUOTE_ENDPOINT,
} from '../adapters/tradfiQuotes.js';
import {
  checkXstocksCatalogHealth,
  fetchXstocksCatalog,
  XSTOCKS_CATALOG_URL,
} from '../adapters/xstocksCatalog.js';
import { FALLBACK_SNAPSHOT } from '../data/fallbackSnapshot.js';
import { classifyActivityRegime } from './metrics.js';

const CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedOverview {
  data: OverviewResponse;
  expiresAt: number;
}

let cache: CachedOverview | null = null;
let inFlightRefresh: Promise<OverviewResponse> | null = null;

async function buildUnifiedRegistry(): Promise<TokenRegistryEntry[]> {
  const byKey = new Map<string, TokenRegistryEntry>();
  for (const entry of TOKEN_REGISTRY) {
    byKey.set(`${entry.chainId}:${entry.address.toLowerCase()}`, entry);
  }

  const liveXstocks = await fetchXstocksCatalog();
  for (const entry of liveXstocks) {
    const key = `${entry.chainId}:${entry.address.toLowerCase()}`;
    const existing = byKey.get(key);
    if (existing) {
      // Enrich curated seed with official logo if missing
      if (!existing.logo && entry.logo) {
        byKey.set(key, { ...existing, logo: entry.logo });
      }
    } else {
      byKey.set(key, entry);
    }
  }

  return Array.from(byKey.values());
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
    const registry = await buildUnifiedRegistry();
    const curatedIds = new Set(TOKEN_REGISTRY.map((t) => t.id));

    // Group entries by chain for fast batched RPC & DexScreener queries
    const solanaEntries = registry.filter((t) => t.chainId === 'solana');
    const evmChainIds = Array.from(
      new Set(registry.filter((t) => t.chainId !== 'solana').map((t) => t.chainId)),
    ) as ChainId[];
    const dexChains = Array.from(new Set(registry.map((t) => t.dexScreenerChain)));
    const allTradFiSymbols = Array.from(
      new Set(registry.map((t) => (t.tradFiSymbol ?? t.underlyingTicker).toUpperCase())),
    );

    const [solanaSupplies, evmSupplyMaps, dexMaps, tradFiQuotes] = await Promise.all([
      fetchSolanaSuppliesBatch(solanaEntries.map((t) => t.address)),
      Promise.all(
        evmChainIds.map(async (chainId) => ({
          chainId,
          map: await fetchEvmSuppliesBatch(
            chainId,
            registry
              .filter((t) => t.chainId === chainId)
              .map((t) => ({ address: t.address, decimals: t.decimals })),
          ),
        })),
      ),
      Promise.all(
        dexChains.map(async (dexChain) => ({
          dexChain,
          map: await fetchDexScreenerBatch(
            dexChain,
            registry
              .filter((t) => t.dexScreenerChain === dexChain)
              .map((t) => t.address),
          ),
        })),
      ),
      fetchTradFiQuotesBatch(allTradFiSymbols),
    ]);

    const evmByChain = new Map(evmSupplyMaps.map((x) => [x.chainId, x.map]));
    const dexByChain = new Map(dexMaps.map((x) => [x.dexChain, x.map]));
    const nowIso = new Date().toISOString();

    const tokens: TokenMetrics[] = [];

    for (const entry of registry) {
      const snap = FALLBACK_SNAPSHOT[entry.id];
      const liveSupply =
        entry.chainId === 'solana'
          ? solanaSupplies.get(entry.address) ?? null
          : evmByChain.get(entry.chainId)?.get(entry.address.toLowerCase()) ?? null;

      const liveMarket =
        dexByChain.get(entry.dexScreenerChain)?.get(entry.address.toLowerCase()) ?? null;

      const supplySource: 'rpc' | 'snapshot' = liveSupply !== null ? 'rpc' : 'snapshot';
      const marketSource: 'dexscreener' | 'snapshot' =
        liveMarket !== null ? 'dexscreener' : 'snapshot';

      const quoteKey = (entry.tradFiSymbol ?? entry.underlyingTicker).toUpperCase();
      const tradFiQuote =
        entry.unitModel === 'custom-unit' ? null : tradFiQuotes.get(quoteKey) ?? null;
      const tradFiPriceUsd = tradFiQuote ? tradFiQuote.priceUsd : null;

      let priceUsd = 0;
      let priceSource: 'dex' | 'tradfi-ref' | 'snapshot' = 'snapshot';
      if (liveMarket && liveMarket.priceUsd > 0) {
        priceUsd = liveMarket.priceUsd;
        priceSource = 'dex';
      } else if (entry.unitModel !== 'custom-unit' && tradFiPriceUsd && tradFiPriceUsd > 0) {
        priceUsd = tradFiPriceUsd;
        priceSource = 'tradfi-ref';
      } else {
        priceUsd = snap?.priceUsd ?? 0;
        priceSource = 'snapshot';
      }

      let totalSupply = liveSupply ?? snap?.totalSupply ?? 0;
      if (totalSupply === 0 && liveMarket?.impliedMarketCapUsd && priceUsd > 0) {
        totalSupply = liveMarket.impliedMarketCapUsd / priceUsd;
      }

      const volume24hUsd = liveMarket ? liveMarket.volume24hUsd : snap?.volume24hUsd ?? 0;
      const liquidityUsd = liveMarket ? liveMarket.liquidityUsd : snap?.liquidityUsd ?? 0;
      const txns24h = liveMarket ? liveMarket.txns24h : snap?.txns24h ?? { buys: 0, sells: 0 };
      const pools = liveMarket ? liveMarket.pools : snap?.pools ?? [];

      // Keep all curated seed tokens + every live catalog token that has real supply or DEX activity
      const isCurated = curatedIds.has(entry.id);
      if (!isCurated && totalSupply <= 0 && liquidityUsd <= 0 && volume24hUsd <= 0) {
        continue;
      }

      let dataSource: DataSourceStatus = 'snapshot';
      if (supplySource === 'rpc' && marketSource === 'dexscreener') {
        dataSource = 'live';
      } else if (supplySource === 'rpc' || marketSource === 'dexscreener') {
        dataSource = 'partial';
      }

      const issuedValueUsd = totalSupply * priceUsd;
      const spreadBps =
        priceSource === 'dex' &&
        entry.unitModel !== 'custom-unit' &&
        tradFiPriceUsd &&
        tradFiPriceUsd > 0 &&
        priceUsd > 0
          ? ((priceUsd - tradFiPriceUsd) / tradFiPriceUsd) * 10000
          : null;
      const tradFiMarketState = tradFiQuote ? tradFiQuote.marketState : null;

      const classified = classifyActivityRegime({
        symbol: entry.symbol,
        chainName: entry.chainName,
        issuedValueUsd,
        volume24hUsd,
        liquidityUsd,
        pools,
        transferModel: entry.transferModel,
      });

      tokens.push({
        ...entry,
        totalSupply,
        priceUsd,
        priceSource,
        tradFiPriceUsd,
        spreadBps,
        tradFiMarketState,
        issuedValueUsd,
        volume24hUsd,
        liquidityUsd,
        txns24h,
        ...classified,
        pools,
        dataSource,
        supplySource,
        marketSource,
        lastUpdated: nowIso,
      });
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
  const [xstocks, tradfi, dex, bnb, solana, eth, arb, base, gnosis] = await Promise.all([
    checkXstocksCatalogHealth(),
    checkTradFiQuotesHealth(),
    checkDexScreenerHealth(),
    checkEvmRpcHealth('bnb'),
    checkSolanaRpcHealth(),
    checkEvmRpcHealth('ethereum'),
    checkEvmRpcHealth('arbitrum'),
    checkEvmRpcHealth('base'),
    checkEvmRpcHealth('gnosis'),
  ]);

  const adapters: AdapterHealthItem[] = [
    {
      id: 'xstocks-catalog',
      name: 'xStocks Public Catalog',
      kind: 'catalog-api',
      endpoint: XSTOCKS_CATALOG_URL,
      status: xstocks.ok ? 'ok' : 'unavailable',
      latencyMs: xstocks.latencyMs,
      detail: xstocks.detail,
    },
    {
      id: 'tradfi-quotes',
      name: 'Yahoo Finance TradFi Quotes',
      kind: 'tradfi-quotes',
      endpoint: TRADFI_QUOTE_ENDPOINT,
      status: tradfi.ok ? 'ok' : 'unavailable',
      latencyMs: tradfi.latencyMs,
      detail: tradfi.detail,
    },
    {
      id: 'dexscreener',
      name: 'DexScreener Batch API',
      kind: 'dex-api',
      endpoint: 'https://api.dexscreener.com/tokens/v1',
      status: dex.ok ? 'ok' : 'unavailable',
      latencyMs: dex.latencyMs,
      detail: dex.detail,
    },
    {
      id: 'bnb',
      name: 'BNB Chain Mainnet RPC',
      kind: 'evm-rpc',
      endpoint: EVM_RPC_URLS.bnb ?? '',
      status: bnb.ok ? 'ok' : 'unavailable',
      latencyMs: bnb.latencyMs,
      detail: bnb.detail,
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
