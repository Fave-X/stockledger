import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPublicClient, formatUnits, http, parseAbi } from 'viem';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const REGISTRY_PATH = path.join(ROOT, 'shared', 'registry.ts');
const OUT_JSON = path.join(ROOT, 'data', 'pool-concentration.json');
const OUT_TS = path.join(ROOT, 'src', 'data', 'poolConcentrationSnapshot.ts');

const BNB_RPC_URL = 'https://bsc-rpc.publicnode.com';
const DEX_PAIR_BASE = 'https://api.dexscreener.com/token-pairs/v1';
const DEX_BATCH_BASE = 'https://api.dexscreener.com/tokens/v1';
const XSTOCKS_CATALOG_URL = 'https://api.xstocks.fi/api/v2/public/assets';
const BATCH_SIZE = 16;
const BATCH_DELAY_MS = 180;
const DEX_TOKEN_BATCH = 30;
const XSTOCKS_MAX_PAGES = 2;

const TRUSTED_MEDIAN_DEXES = new Set([
  'pancakeswap',
  'uniswap',
  'raydium',
  'orca',
  'meteora',
  'aerodrome',
  'sushiswap',
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeMedian(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function parseRegistryEntries(src) {
  const startIdx = src.indexOf('export const TOKEN_REGISTRY');
  const endIdx = src.indexOf('export const UPCOMING_VENUES');
  const slice = startIdx >= 0 && endIdx > startIdx ? src.slice(startIdx, endIdx) : src;
  const blocks = slice.split(/\n  \{\n/).slice(1);
  const out = [];

  for (const rawBlock of blocks) {
    const pick = (key) => {
      const m = rawBlock.match(new RegExp(`\\b${key}:\\s*'([^']*)'`));
      return m ? m[1] : undefined;
    };
    const pickNum = (key) => {
      const m = rawBlock.match(new RegExp(`\\b${key}:\\s*(\\d+)`));
      return m ? Number(m[1]) : 18;
    };
    const id = pick('id');
    const address = pick('address');
    const chainId = pick('chainId');
    const dexScreenerChain = pick('dexScreenerChain');
    if (!id || !address || !chainId || !dexScreenerChain) continue;

    out.push({
      id,
      symbol: pick('symbol') ?? id,
      name: pick('name') ?? id,
      underlyingTicker: pick('underlyingTicker') ?? '',
      underlyingName: pick('underlyingName') ?? '',
      assetClass: pick('assetClass') ?? 'Equity',
      issuerId: pick('issuerId') ?? 'other',
      issuerName: pick('issuerName') ?? 'Unknown',
      chainId,
      chainName: pick('chainName') ?? chainId,
      dexScreenerChain,
      address,
      decimals: pickNum('decimals'),
      explorerUrl: pick('explorerUrl') ?? '',
      unitModel: pick('unitModel') ?? '1:1-share',
    });
  }

  return out;
}

async function fetchJsonWithRetry(url, attempts = 3, timeoutMs = 8000) {
  for (let i = 1; i <= attempts; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (res.status === 429 && i < attempts) {
        clearTimeout(timer);
        await sleep(900 * i);
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      if (i < attempts) await sleep(400 * i);
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function fetchXstocksExtras(existingKeys) {
  const extras = [];
  const chainMap = {
    solana: { chainId: 'solana', chainName: 'Solana', dex: 'solana', dec: 8 },
    ethereum: { chainId: 'ethereum', chainName: 'Ethereum', dex: 'ethereum', dec: 18 },
    arbitrum: { chainId: 'arbitrum', chainName: 'Arbitrum', dex: 'arbitrum', dec: 18 },
    base: { chainId: 'base', chainName: 'Base', dex: 'base', dec: 18 },
    gnosis: { chainId: 'gnosis', chainName: 'Gnosis', dex: 'gnosis', dec: 18 },
    bsc: { chainId: 'bnb', chainName: 'BNB Chain', dex: 'bsc', dec: 18 },
    bnb: { chainId: 'bnb', chainName: 'BNB Chain', dex: 'bsc', dec: 18 },
    'bnb chain': { chainId: 'bnb', chainName: 'BNB Chain', dex: 'bsc', dec: 18 },
    binancesmartchain: { chainId: 'bnb', chainName: 'BNB Chain', dex: 'bsc', dec: 18 },
  };

  let page = 1;
  let hasNext = true;
  while (hasNext && page <= XSTOCKS_MAX_PAGES) {
    const data = await fetchJsonWithRetry(`${XSTOCKS_CATALOG_URL}?page=${page}&limit=100`, 2, 7000);
    const nodes = Array.isArray(data?.nodes) ? data.nodes : [];
    if (nodes.length === 0) break;

    for (const item of nodes) {
      const sym = String(item.symbol ?? '').trim();
      const deployments = Array.isArray(item.deployments) ? item.deployments : [];
      for (const dep of deployments) {
        const netKey = String(dep?.network ?? '').toLowerCase().trim();
        const meta = chainMap[netKey];
        const addr = typeof dep?.address === 'string' ? dep.address.trim() : '';
        if (!meta || !addr) continue;
        const dedupeKey = `${meta.chainId}:${addr.toLowerCase()}`;
        if (existingKeys.has(dedupeKey)) continue;
        existingKeys.add(dedupeKey);
        extras.push({
          id: `xstocks-ext-${sym.toLowerCase().replace(/[^a-z0-9]/g, '')}-${meta.chainId}`,
          symbol: sym,
          name: String(item.name ?? sym),
          underlyingTicker: String(item.underlyingSymbol ?? sym.replace(/x$/i, '')).toUpperCase(),
          underlyingName: String(item.name ?? sym),
          assetClass: 'Equity',
          issuerId: 'xstocks',
          issuerName: 'xStocks (Backed)',
          chainId: meta.chainId,
          chainName: meta.chainName,
          dexScreenerChain: meta.dex,
          address: addr,
          decimals: meta.dec,
          explorerUrl: '',
          unitModel: '1:1-share',
        });
      }
    }

    hasNext = Boolean(data?.page?.hasNextPage);
    page += 1;
  }

  return extras;
}

function cleanTokenPairs(targetAddress, dexChain, rawPairs) {
  if (!Array.isArray(rawPairs)) return { pools: [], excludedAnomalies: 0 };
  const targetLower = targetAddress.toLowerCase();

  const baseMatched = rawPairs
    .filter((p) => !p.chainId || p.chainId.toLowerCase() === dexChain.toLowerCase())
    .filter((p) => !p.baseToken?.address || p.baseToken.address.toLowerCase() === targetLower)
    .map((p) => ({
      dexId: String(p.dexId ?? 'unknown').toLowerCase(),
      pairAddress: String(p.pairAddress ?? ''),
      quoteSymbol: String(p.quoteToken?.symbol ?? 'USD'),
      priceUsd: Number(p.priceUsd ?? 0) || 0,
      liquidityUsd: Number(p.liquidity?.usd ?? 0) || 0,
      volume24hUsd: Number(p.volume?.h24 ?? 0) || 0,
      url: String(p.url ?? `https://dexscreener.com/${dexChain}/${targetAddress}`),
    }))
    .filter((p) => p.pairAddress.length > 0);

  if (baseMatched.length === 0) return { pools: [], excludedAnomalies: 0 };

  let pools = baseMatched;
  let excludedAnomalies = 0;

  const pricedWithLiq = baseMatched.filter((p) => p.priceUsd > 0 && p.liquidityUsd > 0);
  if (pricedWithLiq.length >= 2) {
    const deepPriced = pricedWithLiq.filter((p) => p.liquidityUsd >= 500);
    const preferred = (deepPriced.length > 0 ? deepPriced : pricedWithLiq).filter((p) =>
      TRUSTED_MEDIAN_DEXES.has(p.dexId),
    );
    const refSet =
      preferred.length > 0 ? preferred : deepPriced.length > 0 ? deepPriced : pricedWithLiq;
    const medianPrice = computeMedian(refSet.map((p) => p.priceUsd));
    if (medianPrice > 0) {
      const cleaned = baseMatched.filter(
        (p) =>
          p.priceUsd <= 0 || (p.priceUsd <= medianPrice * 3 && p.priceUsd >= medianPrice / 3),
      );
      if (cleaned.length > 0) {
        excludedAnomalies = baseMatched.length - cleaned.length;
        pools = cleaned;
      }
    }
  }

  pools.sort((a, b) => b.liquidityUsd - a.liquidityUsd);
  return { pools, excludedAnomalies };
}

async function fetchTradFiQuotes(symbols) {
  const quotes = {};
  await Promise.all(
    symbols.map(async (sym) => {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=2d`;
      const data = await fetchJsonWithRetry(url, 2, 6000);
      const price = Number(data?.chart?.result?.[0]?.meta?.regularMarketPrice ?? 0);
      quotes[sym] = Number.isFinite(price) && price > 0 ? price : null;
    }),
  );
  return quotes;
}

async function fetchBnbSupplies(bnbTokens) {
  const client = createPublicClient({ transport: http(BNB_RPC_URL) });
  const abi = parseAbi([
    'function decimals() view returns (uint8)',
    'function totalSupply() view returns (uint256)',
  ]);
  const map = new Map();
  await Promise.all(
    bnbTokens.map(async (tok) => {
      try {
        const [dec, sup] = await Promise.all([
          client.readContract({ address: tok.address, abi, functionName: 'decimals' }),
          client.readContract({ address: tok.address, abi, functionName: 'totalSupply' }),
        ]);
        map.set(tok.address.toLowerCase(), Number(formatUnits(sup, Number(dec))));
      } catch {
        map.set(tok.address.toLowerCase(), null);
      }
    }),
  );
  return map;
}

async function main() {
  const registrySrc = fs.readFileSync(REGISTRY_PATH, 'utf8');
  const curated = parseRegistryEntries(registrySrc);
  const seenKeys = new Set(curated.map((t) => `${t.chainId}:${t.address.toLowerCase()}`));
  const extras = await fetchXstocksExtras(seenKeys);
  const allTokens = [...curated, ...extras];

  console.log(
    `Scanning ${allTokens.length} token deployments (${curated.length} curated + ${extras.length} live xStocks extras)...`,
  );

  const uniquePools = new Map();
  const perTokenResults = new Map();

  // 1) Deep per-token scan for all curated registry entries (complete pair lists, incl. BSC!)
  for (let i = 0; i < curated.length; i += BATCH_SIZE) {
    const batch = curated.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (tok) => {
        const url = `${DEX_PAIR_BASE}/${encodeURIComponent(tok.dexScreenerChain)}/${encodeURIComponent(tok.address)}`;
        const raw = await fetchJsonWithRetry(url, 3, 8000);
        const rawPairs = Array.isArray(raw) ? raw : Array.isArray(raw?.pairs) ? raw.pairs : [];
        const cleaned = cleanTokenPairs(tok.address, tok.dexScreenerChain, rawPairs);
        perTokenResults.set(tok.id, cleaned);
        for (const p of cleaned.pools) {
          const poolKey = `${tok.chainId}:${p.pairAddress.toLowerCase()}`;
          if (!uniquePools.has(poolKey)) {
            uniquePools.set(poolKey, { chainId: tok.chainId, chainName: tok.chainName, ...p });
          }
        }
      }),
    );
    if (i + BATCH_SIZE < curated.length) await sleep(BATCH_DELAY_MS);
  }

  // 2) Fast 30-address batched scan for xStocks v2 catalog extras across all chains
  const extrasByDexChain = new Map();
  for (const tok of extras) {
    const list = extrasByDexChain.get(tok.dexScreenerChain) ?? [];
    list.push(tok);
    extrasByDexChain.set(tok.dexScreenerChain, list);
  }

  for (const [dexChain, list] of extrasByDexChain.entries()) {
    const tokenByAddr = new Map(list.map((t) => [t.address.toLowerCase(), t]));
    for (let i = 0; i < list.length; i += DEX_TOKEN_BATCH) {
      const slice = list.slice(i, i + DEX_TOKEN_BATCH);
      const url = `${DEX_BATCH_BASE}/${encodeURIComponent(dexChain)}/${slice.map((t) => t.address).join(',')}`;
      const raw = await fetchJsonWithRetry(url, 3, 8000);
      const rawPairs = Array.isArray(raw) ? raw : Array.isArray(raw?.pairs) ? raw.pairs : [];
      const grouped = new Map();
      for (const p of rawPairs) {
        const baseAddr = p?.baseToken?.address?.toLowerCase();
        if (!baseAddr || !tokenByAddr.has(baseAddr)) continue;
        const arr = grouped.get(baseAddr) ?? [];
        arr.push(p);
        grouped.set(baseAddr, arr);
      }
      for (const [baseAddr, pairs] of grouped.entries()) {
        const tok = tokenByAddr.get(baseAddr);
        const cleaned = cleanTokenPairs(tok.address, dexChain, pairs);
        perTokenResults.set(tok.id, cleaned);
        for (const p of cleaned.pools) {
          const poolKey = `${tok.chainId}:${p.pairAddress.toLowerCase()}`;
          if (!uniquePools.has(poolKey)) {
            uniquePools.set(poolKey, { chainId: tok.chainId, chainName: tok.chainName, ...p });
          }
        }
      }
      await sleep(160);
    }
  }

  const allPools = Array.from(uniquePools.values());
  const totalPoolsIndexed = allPools.length;
  const activePools = allPools.filter((p) => p.liquidityUsd >= 10_000 && p.volume24hUsd >= 100);
  const dustPools = allPools.filter((p) => !(p.liquidityUsd >= 10_000 && p.volume24hUsd >= 100));
  const totalLiquidityUsd = allPools.reduce((acc, p) => acc + p.liquidityUsd, 0);
  const totalVolume24hUsd = allPools.reduce((acc, p) => acc + p.volume24hUsd, 0);
  const liqList = allPools.map((p) => p.liquidityUsd);

  const bucketDefs = [
    { id: 'under-1k', label: 'Under $1K (dead dust)', test: (v) => v < 1_000 },
    { id: '1k-10k', label: '$1K – $10K (very thin)', test: (v) => v >= 1_000 && v < 10_000 },
    { id: '10k-100k', label: '$10K – $100K (thin)', test: (v) => v >= 10_000 && v < 100_000 },
    { id: '100k-500k', label: '$100K – $500K (medium)', test: (v) => v >= 100_000 && v < 500_000 },
    { id: '500k-plus', label: '$500K+ (deeper pools)', test: (v) => v >= 500_000 },
  ];

  const buckets = bucketDefs.map((b) => {
    const matched = allPools.filter((p) => b.test(p.liquidityUsd));
    const liq = matched.reduce((acc, p) => acc + p.liquidityUsd, 0);
    return {
      id: b.id,
      label: b.label,
      poolCount: matched.length,
      sharePct: totalPoolsIndexed > 0 ? Number(((matched.length / totalPoolsIndexed) * 100).toFixed(1)) : 0,
      liquidityUsd: Math.round(liq),
    };
  });

  const chainGroups = new Map();
  for (const p of allPools) {
    const existing = chainGroups.get(p.chainId) ?? {
      chainId: p.chainId,
      chainName: p.chainName,
      pools: [],
    };
    existing.pools.push(p);
    chainGroups.set(p.chainId, existing);
  }

  const byChain = Array.from(chainGroups.values())
    .map((g) => {
      const act = g.pools.filter((p) => p.liquidityUsd >= 10_000 && p.volume24hUsd >= 100).length;
      const totLiq = g.pools.reduce((acc, p) => acc + p.liquidityUsd, 0);
      const totVol = g.pools.reduce((acc, p) => acc + p.volume24hUsd, 0);
      return {
        chainId: g.chainId,
        chainName: g.chainName,
        poolCount: g.pools.length,
        activePoolCount: act,
        dustSharePct:
          g.pools.length > 0 ? Number((((g.pools.length - act) / g.pools.length) * 100).toFixed(1)) : 0,
        totalLiquidityUsd: Math.round(totLiq),
        totalVolume24hUsd: Math.round(totVol),
        medianPoolLiquidityUsd: Math.round(computeMedian(g.pools.map((p) => p.liquidityUsd))),
      };
    })
    .sort((a, b) => {
      if (a.chainId === 'bnb') return -1;
      if (b.chainId === 'bnb') return 1;
      return b.totalLiquidityUsd - a.totalLiquidityUsd;
    });

  // Live BNB flagship enrichment
  const bnbTokens = curated.filter((t) => t.chainId === 'bnb');
  const [bnbSupplies, tradFiQuotes] = await Promise.all([
    fetchBnbSupplies(bnbTokens),
    fetchTradFiQuotes(['NVDA', 'TSLA', 'GOOGL', 'AAPL', 'MSFT']),
  ]);

  const bnbFlagships = bnbTokens.map((tok) => {
    const res = perTokenResults.get(tok.id) ?? { pools: [], excludedAnomalies: 0 };
    const top = res.pools[0] ?? null;
    const priced = res.pools.filter((p) => p.priceUsd > 0 && p.liquidityUsd > 0);
    const liqSum = priced.reduce((acc, p) => acc + p.liquidityUsd, 0);
    const priceUsd =
      liqSum > 0
        ? priced.reduce((acc, p) => acc + p.priceUsd * p.liquidityUsd, 0) / liqSum
        : top?.priceUsd ?? 0;
    const totalSupply = bnbSupplies.get(tok.address.toLowerCase()) ?? 0;
    const tradFiPriceUsd = tradFiQuotes[tok.underlyingTicker] ?? null;
    const spreadBps =
      tradFiPriceUsd && tradFiPriceUsd > 0 && priceUsd > 0
        ? Math.round(((priceUsd - tradFiPriceUsd) / tradFiPriceUsd) * 10_000)
        : null;
    const totalLiq = res.pools.reduce((acc, p) => acc + p.liquidityUsd, 0);
    const totalVol = res.pools.reduce((acc, p) => acc + p.volume24hUsd, 0);

    return {
      id: tok.id,
      symbol: tok.symbol,
      name: tok.name,
      underlyingTicker: tok.underlyingTicker,
      assetClass: tok.assetClass,
      issuerId: tok.issuerId,
      issuerName: tok.issuerName,
      address: tok.address,
      bscScanUrl: tok.explorerUrl || `https://bscscan.com/token/${tok.address}`,
      isBep677Multiplier: tok.issuerId === 'bstocks',
      totalSupply: Number(totalSupply.toFixed(2)),
      priceUsd: Number(priceUsd.toFixed(2)),
      tradFiPriceUsd: tradFiPriceUsd !== null ? Number(tradFiPriceUsd.toFixed(2)) : null,
      spreadBps,
      issuedValueUsd: Math.round(totalSupply * priceUsd),
      topPoolDex: top?.dexId ?? 'none',
      topPoolQuote: top?.quoteSymbol ?? 'USD',
      topPoolLiquidityUsd: Math.round(top?.liquidityUsd ?? 0),
      topPoolUrl: top?.url ?? `https://bscscan.com/token/${tok.address}`,
      totalLiquidityUsd: Math.round(totalLiq),
      volume24hUsd: Math.round(totalVol),
      poolCount: res.pools.length,
      excludedAnomalyCount: res.excludedAnomalies,
    };
  });

  const payload = {
    measuredAt: new Date().toISOString(),
    sourceScript: 'scripts/build-pool-concentration.mjs',
    tokensScanned: allTokens.length,
    totalPoolsIndexed,
    activePoolsCount: activePools.length,
    dustPoolsCount: dustPools.length,
    dustSharePct:
      totalPoolsIndexed > 0 ? Number(((dustPools.length / totalPoolsIndexed) * 100).toFixed(1)) : 0,
    totalLiquidityUsd: Math.round(totalLiquidityUsd),
    totalVolume24hUsd: Math.round(totalVolume24hUsd),
    avgPoolLiquidityUsd:
      totalPoolsIndexed > 0 ? Math.round(totalLiquidityUsd / totalPoolsIndexed) : 0,
    medianPoolLiquidityUsd: Math.round(computeMedian(liqList)),
    buckets,
    byChain,
    bnbFlagships,
    externalBenchmark: {
      source: 'TrueHold Global Tokenized Stock Census (Dec 3, 2026)',
      tokenizedStocks: 3820,
      issuers: 7,
      chains: 14,
      totalPools: 3796,
      totalLiquidityUsd: 213_700_000,
      avgPoolLiquidityUsd: 56_000,
      inactiveDustSharePct: 80,
    },
  };

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_TS), { recursive: true });
  fs.writeFileSync(OUT_JSON, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const tsContent = `// Generated by scripts/build-pool-concentration.mjs (\`npm run census:pools\`)
// Repeatable, address-pinned snapshot — do NOT scrape 1,000+ pools live in the browser.

export interface PoolBucket {
  id: string;
  label: string;
  poolCount: number;
  sharePct: number;
  liquidityUsd: number;
}

export interface ChainConcentrationRow {
  chainId: string;
  chainName: string;
  poolCount: number;
  activePoolCount: number;
  dustSharePct: number;
  totalLiquidityUsd: number;
  totalVolume24hUsd: number;
  medianPoolLiquidityUsd: number;
}

export interface BnbFlagshipRow {
  id: string;
  symbol: string;
  name: string;
  underlyingTicker: string;
  assetClass: string;
  issuerId: string;
  issuerName: string;
  address: string;
  bscScanUrl: string;
  isBep677Multiplier: boolean;
  totalSupply: number;
  priceUsd: number;
  tradFiPriceUsd: number | null;
  spreadBps: number | null;
  issuedValueUsd: number;
  topPoolDex: string;
  topPoolQuote: string;
  topPoolLiquidityUsd: number;
  topPoolUrl: string;
  totalLiquidityUsd: number;
  volume24hUsd: number;
  poolCount: number;
  excludedAnomalyCount: number;
}

export interface PoolConcentrationSnapshot {
  measuredAt: string;
  sourceScript: string;
  tokensScanned: number;
  totalPoolsIndexed: number;
  activePoolsCount: number;
  dustPoolsCount: number;
  dustSharePct: number;
  totalLiquidityUsd: number;
  totalVolume24hUsd: number;
  avgPoolLiquidityUsd: number;
  medianPoolLiquidityUsd: number;
  buckets: PoolBucket[];
  byChain: ChainConcentrationRow[];
  bnbFlagships: BnbFlagshipRow[];
  externalBenchmark: {
    source: string;
    tokenizedStocks: number;
    issuers: number;
    chains: number;
    totalPools: number;
    totalLiquidityUsd: number;
    avgPoolLiquidityUsd: number;
    inactiveDustSharePct: number;
  };
}

export const POOL_CONCENTRATION_SNAPSHOT: PoolConcentrationSnapshot = ${JSON.stringify(payload, null, 2)};
`;
  fs.writeFileSync(OUT_TS, tsContent, 'utf8');

  console.log(
    JSON.stringify(
      {
        ok: true,
        tokensScanned: payload.tokensScanned,
        totalPoolsIndexed: payload.totalPoolsIndexed,
        activePoolsCount: payload.activePoolsCount,
        dustSharePct: payload.dustSharePct,
        avgPoolLiquidityUsd: payload.avgPoolLiquidityUsd,
        medianPoolLiquidityUsd: payload.medianPoolLiquidityUsd,
        byChain: payload.byChain.map((c) => `${c.chainId}:${c.poolCount}pools($${c.totalLiquidityUsd})`),
        bnbFlagships: payload.bnbFlagships.map(
          (b) => `${b.symbol}:$${b.priceUsd}(top=$${b.topPoolLiquidityUsd}@${b.topPoolDex},excl=${b.excludedAnomalyCount})`,
        ),
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error('CENSUS_FAILED:', err?.message ?? String(err));
  process.exit(1);
});
