import type { DexPool } from '../../shared/types.js';

const DEXSCREENER_BASE = 'https://api.dexscreener.com/token-pairs/v1';
const API_TIMEOUT_MS = 6000;

interface RawDexPair {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  quoteToken?: {
    symbol?: string;
  };
  priceUsd?: string;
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
}

export async function fetchDexScreenerPairs(
  chainId: string,
  tokenAddress: string,
): Promise<DexScreenerMarketResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const url = `${DEXSCREENER_BASE}/${encodeURIComponent(chainId)}/${encodeURIComponent(tokenAddress)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = (await res.json()) as RawDexPair[] | { pairs?: RawDexPair[] };
    const rawPairs = Array.isArray(data) ? data : data?.pairs ?? [];

    if (!Array.isArray(rawPairs) || rawPairs.length === 0) {
      return null;
    }

    const matching = rawPairs
      .filter((p) => !p.chainId || p.chainId.toLowerCase() === chainId.toLowerCase())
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
      }))
      .sort((a, b) => b.liquidityUsd - a.liquidityUsd);

    if (matching.length === 0) return null;

    const topPools = matching.slice(0, 8);
    const totalLiquidity = matching.reduce((acc, p) => acc + p.liquidityUsd, 0);
    const totalVolume = matching.reduce((acc, p) => acc + p.volume24hUsd, 0);
    const totalBuys = matching.reduce((acc, p) => acc + p.txns24h.buys, 0);
    const totalSells = matching.reduce((acc, p) => acc + p.txns24h.sells, 0);

    // Liquidity-weighted price across pools that have a valid price & liquidity
    const pricedPools = matching.filter((p) => p.priceUsd > 0 && p.liquidityUsd > 0);
    let priceUsd = 0;
    if (pricedPools.length > 0) {
      const liqSum = pricedPools.reduce((acc, p) => acc + p.liquidityUsd, 0);
      priceUsd =
        pricedPools.reduce((acc, p) => acc + p.priceUsd * p.liquidityUsd, 0) / liqSum;
    } else {
      priceUsd = matching.find((p) => p.priceUsd > 0)?.priceUsd ?? 0;
    }

    return {
      priceUsd,
      liquidityUsd: totalLiquidity,
      volume24hUsd: totalVolume,
      txns24h: { buys: totalBuys, sells: totalSells },
      pools: topPools,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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
      `${DEXSCREENER_BASE}/solana/Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh`,
      { signal: controller.signal },
    );
    const latencyMs = Date.now() - start;
    if (!res.ok) return { ok: false, latencyMs: null, detail: `HTTP ${res.status}` };
    return { ok: true, latencyMs, detail: 'DEX pair feed responding' };
  } catch {
    return { ok: false, latencyMs: null, detail: 'API unreachable or timed out' };
  } finally {
    clearTimeout(timer);
  }
}
