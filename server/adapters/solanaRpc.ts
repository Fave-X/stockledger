export const SOLANA_RPC_URL = 'https://solana-rpc.publicnode.com';
const SOLANA_FALLBACK_RPC = 'https://api.mainnet-beta.solana.com';
const RPC_TIMEOUT_MS = 5000;
const CHUNK_SIZE = 100;

function parseMintSupply(rawSupply: string, decimals: number): number | null {
  try {
    const raw = BigInt(rawSupply);
    if (raw === 0n) return 0;
    const divisor = 10n ** BigInt(decimals);
    const whole = raw / divisor;
    const remainder = raw % divisor;
    const fracStr = remainder.toString().padStart(decimals, '0').slice(0, 6);
    const val = Number(`${whole.toString()}.${fracStr}`);
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

async function fetchMultipleAccountsChunk(
  rpcUrl: string,
  mints: string[],
): Promise<Map<string, number> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);

  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getMultipleAccounts',
        params: [mints, { encoding: 'jsonParsed' }],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: {
        value?: Array<{
          data?: {
            parsed?: {
              info?: {
                supply?: string;
                decimals?: number;
              };
            };
          };
        } | null>;
      };
      error?: unknown;
    };

    if (json.error || !Array.isArray(json.result?.value)) return null;

    const out = new Map<string, number>();
    for (let i = 0; i < mints.length; i += 1) {
      const info = json.result.value[i]?.data?.parsed?.info;
      if (!info || typeof info.supply !== 'string' || typeof info.decimals !== 'number') {
        continue;
      }
      const parsed = parseMintSupply(info.supply, info.decimals);
      if (parsed !== null) {
        out.set(mints[i], parsed);
      }
    }
    return out;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSolanaSuppliesBatch(
  mintAddresses: string[],
): Promise<Map<string, number>> {
  const results = new Map<string, number>();
  const unique = Array.from(new Set(mintAddresses));
  if (unique.length === 0) return results;

  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
    chunks.push(unique.slice(i, i + CHUNK_SIZE));
  }

  const settled = await Promise.all(
    chunks.map(async (chunk) => {
      const primary = await fetchMultipleAccountsChunk(SOLANA_RPC_URL, chunk);
      if (primary && primary.size > 0) return primary;
      const fallback = await fetchMultipleAccountsChunk(SOLANA_FALLBACK_RPC, chunk);
      return fallback ?? new Map<string, number>();
    }),
  );

  for (const map of settled) {
    for (const [k, v] of map.entries()) {
      results.set(k, v);
    }
  }
  return results;
}

export async function fetchSolanaTokenSupply(mintAddress: string): Promise<number | null> {
  const map = await fetchSolanaSuppliesBatch([mintAddress]);
  return map.get(mintAddress) ?? null;
}

export async function checkSolanaRpcHealth(): Promise<{
  ok: boolean;
  latencyMs: number | null;
  detail: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);
  const start = Date.now();

  try {
    const res = await fetch(SOLANA_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSlot',
      }),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - start;
    if (!res.ok) return { ok: false, latencyMs: null, detail: `HTTP ${res.status}` };
    const json = (await res.json()) as { result?: number };
    if (typeof json.result === 'number') {
      return { ok: true, latencyMs, detail: `Slot #${json.result.toLocaleString()}` };
    }
    return { ok: false, latencyMs: null, detail: 'Unexpected RPC response' };
  } catch {
    return { ok: false, latencyMs: null, detail: 'RPC unreachable or timed out' };
  } finally {
    clearTimeout(timer);
  }
}
