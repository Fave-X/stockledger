import type { TokenRegistryEntry } from '../../shared/types.js';

export const XSTOCKS_CATALOG_URL = 'https://api.xstocks.fi/api/v2/public/assets';
const TIMEOUT_MS = 4500;
const CATALOG_TTL_MS = 30 * 60 * 1000;
const MAX_PAGES = 5;

interface RawXstockDeployment {
  network?: string;
  address?: string;
}

interface RawXstockAsset {
  name?: string;
  symbol?: string;
  underlyingSymbol?: string;
  logo?: string | null;
  description?: string;
  deployments?: RawXstockDeployment[];
}

interface RawXstockPageResponse {
  nodes?: RawXstockAsset[];
  page?: {
    currentPage?: number;
    hasNextPage?: boolean;
  };
}

let catalogCache: { entries: TokenRegistryEntry[]; expiresAt: number } | null = null;

async function fetchPage(page: number): Promise<RawXstockPageResponse | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${XSTOCKS_CATALOG_URL}?page=${page}&limit=100`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as RawXstockPageResponse;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchXstocksCatalog(): Promise<TokenRegistryEntry[]> {
  if (catalogCache && Date.now() < catalogCache.expiresAt) {
    return catalogCache.entries;
  }

  const first = await fetchPage(1);
  if (!first?.nodes || !Array.isArray(first.nodes)) {
    return [];
  }

  const allNodes: RawXstockAsset[] = [...first.nodes];

  if (first.page?.hasNextPage) {
    const pageNums: number[] = [];
    for (let p = 2; p <= MAX_PAGES; p += 1) pageNums.push(p);
    const rest = await Promise.all(pageNums.map((p) => fetchPage(p)));
    for (const r of rest) {
      if (r?.nodes && Array.isArray(r.nodes)) {
        allNodes.push(...r.nodes);
      }
    }
  }

  const seen = new Set<string>();
  const entries: TokenRegistryEntry[] = [];

  for (const asset of allNodes) {
    const symbol = asset.symbol?.trim();
    const solDep = asset.deployments?.find(
      (d) => d.network?.toLowerCase() === 'solana' && d.address,
    );
    const address = solDep?.address?.trim();
    if (!symbol || !address) continue;

    const dedupeKey = `solana:${address.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const name = asset.name?.trim() || `${symbol} xStock`;
    const underlyingTicker =
      asset.underlyingSymbol?.trim() || symbol.replace(/x$/i, '').toUpperCase();
    const underlyingName = name.replace(/\s*xStock$/i, '').trim() || underlyingTicker;
    const isEtf = /\b(ETF|S&P|QQQ|Trust|Index|Fund|Bond|Treasury|UCITS|iShares|SPDR|Vanguard)\b/i.test(
      name,
    );

    entries.push({
      id: `xstocks-${symbol.toLowerCase().replace(/[^a-z0-9]/g, '')}-solana`,
      symbol,
      name,
      underlyingTicker,
      underlyingName,
      assetClass: isEtf ? 'ETF' : 'Equity',
      issuerId: 'xstocks',
      issuerName: 'xStocks (Backed)',
      chainId: 'solana',
      chainName: 'Solana',
      address,
      dexScreenerChain: 'solana',
      decimals: 8,
      transferModel: 'permissionless',
      explorerUrl: `https://solscan.io/token/${address}`,
      logo: asset.logo ?? undefined,
      notes: `Live catalog entry from xStocks v2 API (${underlyingTicker} Token-2022 SPL deployment on Solana).`,
    });
  }

  if (entries.length > 0) {
    catalogCache = { entries, expiresAt: Date.now() + CATALOG_TTL_MS };
  }

  return entries;
}

export async function checkXstocksCatalogHealth(): Promise<{
  ok: boolean;
  latencyMs: number | null;
  detail: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const start = Date.now();
  try {
    const res = await fetch(`${XSTOCKS_CATALOG_URL}?page=1&limit=1`, {
      signal: controller.signal,
    });
    const latencyMs = Date.now() - start;
    if (!res.ok) return { ok: false, latencyMs: null, detail: `HTTP ${res.status}` };
    const count = catalogCache?.entries.length ?? 0;
    return {
      ok: true,
      latencyMs,
      detail: count > 0 ? `${count} Solana assets indexed` : 'Asset catalog responding',
    };
  } catch {
    return { ok: false, latencyMs: null, detail: 'Catalog unreachable or timed out' };
  } finally {
    clearTimeout(timer);
  }
}
