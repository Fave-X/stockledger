import type { DexPool } from '../../shared/types.js';

const DEXSCREENER_PAIR_BASE = 'https://api.dexscreener.com/token-pairs/v1';
const DEXSCREENER_BATCH_BASE = 'https://api.dexscreener.com/tokens/v1';
const API_TIMEOUT_MS = 5000;
const BATCH_SIZE = 30;

interface RawDexPair {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  baseToken?: {
    address?: string;
    symbol?: string;
  };
  quoteToken?: {
    symbol?: string;
  };
  priceUsd?: string;
  marketCap?: number;
  fdv?: number;
  txns?: {
    h24?: {
      buys?: number;
      sells?: number;
    };
  };
  volume?: {
    h24?: number;
  };
  liquidity?: {
    usd?: number;
  };
}

export interface DexScreenerMarketResult {
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  txns24h: {
    buys: number;
    sells: number;
  };
  pools: DexPool[];
  impliedMarketCapUsd?: number;
}

const TRUSTED_MEDIAN_DEXES = new Set([
  'pancakeswap',
  'uniswap',
  'raydium',
  'orca',
  'meteora',
  'aerodrome',
  'sushiswap',
]);

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function summarizePairs(
  chainId: string,
  tokenAddress: string,
  rawPairs: RawDexPair[],
): DexScreenerMarketResult | null {
  if (!Array.isArray(rawPairs) || rawPairs.length === 0) return null;

  const targetAddrLower = tokenAddress.toLowerCase();
  const baseMatched = rawPairs
    .filter((p) => !p.chainId || p.chainId.toLowerCase() === chainId.toLowerCase())
    // Exclude spam/unrelated tokens that pair against this stock as the quote token
    .filter((p) => !p.baseToken?.address || p.baseToken.address.toLowerCase() === targetAddrLower)
    .map((p): DexPool => ({
      dexId: p.dexId ?? 'unknown',
      pairAddress: p.pairAddress ?? '',
      quoteSymbol: p.quoteToken?.symbol ?? 'USD',
      priceUsd: Number(p.priceUsd ?? 0) || 0,
      liquidityUsd: Number(p.liquidity?.usd ?? 0) || 0,
      volume24hUsd: Number(p.volume?.h24 ?? 0) || 0,
      txns24h: {
        buys: Number(p.txns?.h24?.buys ?? 0) || 0,
        sells: Number(p.txns?.h24?.sells ?? 0) || 0,
      },
      url: p.url ?? `https://dexscreener.com/${chainId}/${tokenAddress}`,
    }));

  if (baseMatched.length === 0) return null;

  // Exclude extreme price-outlier pools (e.g. broken quote venues >3x or <0.33x median)
  const pricedWithLiq = baseMatched.filter((p) => p.priceUsd > 0 && p.liquidityUsd > 0);
  let matching = baseMatched;
  if (pricedWithLiq.length >= 2) {
    const deepPriced = pricedWithLiq.filter((p) => p.liquidityUsd >= 500);
    const preferred = (deepPriced.length > 0 ? deepPriced : pricedWithLiq).filter((p) =>
      TRUSTED_MEDIAN_DEXES.has(p.dexId.toLowerCase()),
    );
    const refSet =
      preferred.length > 0 ? preferred : deepPriced.length > 0 ? deepPriced : pricedWithLiq;
    const medianPrice = computeMedian(refSet.map((p) => p.priceUsd));
    if (medianPrice > 0) {
      const cleaned = baseMatched.filter(
        (p) =>
          p.priceUsd <= 0 || (p.priceUsd <= medianPrice * 3 && p.priceUsd >= medianPrice / 3),
      );
      if (cleaned.length > 0) matching = cleaned;
    }
  }

  matching = matching.sort((a, b) => b.liquidityUsd - a.liquidityUsd);

  const totalLiquidity = matching.reduce((acc, p) => acc + p.liquidityUsd, 0);
  const totalVolume = matching.reduce((acc, p) => acc + p.volume24hUsd, 0);
  const totalBuys = matching.reduce((acc, p) => acc + p.txns24h.buys, 0);
  const totalSells = matching.reduce((acc, p) => acc + p.txns24h.sells, 0);

  const pricedPools = matching.filter((p) => p.priceUsd > 0 && p.liquidityUsd > 0);
  let priceUsd = 0;
  if (pricedPools.length > 0) {
    const liqSum = pricedPools.reduce((acc, p) => acc + p.liquidityUsd, 0);
    priceUsd =
      pricedPools.reduce((acc, p) => acc + p.priceUsd * p.liquidityUsd, 0) / liqSum;
  } else {
    priceUsd = matching.find((p) => p.priceUsd > 0)?.priceUsd ?? 0;
  }

  const mcapPair = rawPairs.find(
    (p) =>
      (!p.baseToken?.address || p.baseToken.address.toLowerCase() === targetAddrLower) &&
      ((p.marketCap ?? 0) > 0 || (p.fdv ?? 0) > 0),
  );
  const impliedMarketCapUsd = mcapPair?.marketCap || mcapPair?.fdv || undefined;

  return {
    priceUsd,
    liquidityUsd: totalLiquidity,
    volume24hUsd: totalVolume,
    txns24h: { buys: totalBuys, sells: totalSells },
    pools: matching.slice(0, 8),
    impliedMarketCapUsd,
  };
}

export async function fetchDexScreenerPairs(
  chainId: string,
  tokenAddress: string,
): Promise<DexScreenerMarketResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const url = `${DEXSCREENER_PAIR_BASE}/${encodeURIComponent(chainId)}/${encodeURIComponent(tokenAddress)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RawDexPair[] | { pairs?: RawDexPair[] };
    const rawPairs = Array.isArray(data) ? data : data?.pairs ?? [];
    return summarizePairs(chainId, tokenAddress, rawPairs);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBatchChunk(
  chainId: string,
  addresses: string[],
): Promise<RawDexPair[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const url = `${DEXSCREENER_BATCH_BASE}/${encodeURIComponent(chainId)}/${addresses.join(',')}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as RawDexPair[] | { pairs?: RawDexPair[] };
    return Array.isArray(data) ? data : data?.pairs ?? [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDexScreenerBatch(
  chainId: string,
  addresses: string[],
): Promise<Map<string, DexScreenerMarketResult>> {
  const out = new Map<string, DexScreenerMarketResult>();
  const unique = Array.from(new Set(addresses));
  if (unique.length === 0) return out;

  // On BSC, `/tokens/v1/bsc/` returns only 1 pair per token and can drop main PancakeSwap venues.
  // Query `/token-pairs/v1/bsc/{address}` per address for complete official pool depth.
  if (chainId.toLowerCase() === 'bsc') {
    const results = await Promise.all(
      unique.map(async (addr) => ({
        addr: addr.toLowerCase(),
        data: await fetchDexScreenerPairs('bsc', addr),
      })),
    );
    for (const item of results) {
      if (item.data) out.set(item.addr, item.data);
    }
    return out;
  }

  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    chunks.push(unique.slice(i, i + BATCH_SIZE));
  }

  const chunkResults = await Promise.all(chunks.map((c) => fetchBatchChunk(chainId, c)));
  const grouped = new Map<string, RawDexPair[]>();

  for (const pairs of chunkResults) {
    for (const pair of pairs) {
      const addr = pair.baseToken?.address?.toLowerCase();
      if (!addr) continue;
      const list = grouped.get(addr);
      if (list) list.push(pair);
      else grouped.set(addr, [pair]);
    }
  }

  for (const [addrLower, pairs] of grouped.entries()) {
    const summary = summarizePairs(chainId, addrLower, pairs);
    if (summary) out.set(addrLower, summary);
  }
  return out;
}

export async function checkDexScreenerHealth(): Promise<{
  ok: boolean;
  latencyMs: number | null;
  detail: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  const start = Date.now();

  try {
    const res = await fetch(
      `${DEXSCREENER_BATCH_BASE}/solana/Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh,XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX`,
      { signal: controller.signal },
    );
    const latencyMs = Date.now() - start;
    if (!res.ok) return { ok: false, latencyMs: null, detail: `HTTP ${res.status}` };
    return { ok: true, latencyMs, detail: 'Batched DEX pair feed responding' };
  } catch {
    return { ok: false, latencyMs: null, detail: 'API unreachable or timed out' };
  } finally {
    clearTimeout(timer);
  }
}
