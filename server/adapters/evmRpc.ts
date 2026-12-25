import type { ChainId } from '../../shared/types.js';

export const EVM_RPC_URLS: Partial<Record<ChainId, string>> = {
  bnb: 'https://bsc-rpc.publicnode.com',
  ethereum: 'https://ethereum-rpc.publicnode.com',
  arbitrum: 'https://arbitrum-one-rpc.publicnode.com',
  base: 'https://base-rpc.publicnode.com',
  gnosis: 'https://gnosis-rpc.publicnode.com',
  avalanche: 'https://avalanche-c-chain-rpc.publicnode.com',
};

const TOTAL_SUPPLY_SELECTOR = '0x18160ddd';
const DECIMALS_SELECTOR = '0x313ce567';
const RPC_TIMEOUT_MS = 5000;

async function jsonRpcCall(
  rpcUrl: string,
  method: string,
  params: unknown[],
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);

  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method,
        params,
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string; error?: unknown };
    if (json.error || typeof json.result !== 'string' || json.result === '0x') {
      return null;
    }
    return json.result;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function hexToFloat(hex: string, decimals: number): number {
  try {
    const raw = BigInt(hex);
    if (raw === 0n) return 0;
    const divisor = 10n ** BigInt(decimals);
    const whole = raw / divisor;
    const remainder = raw % divisor;
    const fracStr = remainder.toString().padStart(decimals, '0').slice(0, 6);
    return Number(`${whole.toString()}.${fracStr}`);
  } catch {
    return NaN;
  }
}

export async function fetchEvmTotalSupply(
  chainId: ChainId,
  address: string,
  fallbackDecimals: number,
): Promise<number | null> {
  const rpcUrl = EVM_RPC_URLS[chainId];
  if (!rpcUrl) return null;

  const [supplyHex, decimalsHex] = await Promise.all([
    jsonRpcCall(rpcUrl, 'eth_call', [{ to: address, data: TOTAL_SUPPLY_SELECTOR }, 'latest']),
    jsonRpcCall(rpcUrl, 'eth_call', [{ to: address, data: DECIMALS_SELECTOR }, 'latest']),
  ]);

  if (!supplyHex) return null;

  let decimals = fallbackDecimals;
  if (decimalsHex) {
    const parsed = Number(BigInt(decimalsHex));
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 36) {
      decimals = parsed;
    }
  }

  const supply = hexToFloat(supplyHex, decimals);
  return Number.isFinite(supply) ? supply : null;
}

export async function fetchEvmSuppliesBatch(
  chainId: ChainId,
  tokens: Array<{ address: string; decimals: number }>,
): Promise<Map<string, number>> {
  const results = new Map<string, number>();
  const rpcUrl = EVM_RPC_URLS[chainId];
  if (!rpcUrl || tokens.length === 0) return results;

  const batchPayload = tokens.map((t, idx) => ({
    jsonrpc: '2.0',
    id: idx + 1,
    method: 'eth_call',
    params: [{ to: t.address, data: TOTAL_SUPPLY_SELECTOR }, 'latest'],
  }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);

  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batchPayload),
      signal: controller.signal,
    });
    if (res.ok) {
      const json = (await res.json()) as Array<{
        id?: number;
        result?: string;
        error?: unknown;
      }>;
      if (Array.isArray(json)) {
        for (const item of json) {
          if (
            typeof item.id !== 'number' ||
            item.error ||
            typeof item.result !== 'string' ||
            item.result === '0x'
          ) {
            continue;
          }
          const tok = tokens[item.id - 1];
          if (!tok) continue;
          const supply = hexToFloat(item.result, tok.decimals);
          if (Number.isFinite(supply)) {
            results.set(tok.address.toLowerCase(), supply);
          }
        }
        if (results.size > 0) return results;
      }
    }
  } catch {
    // Fall through to individual requests below
  } finally {
    clearTimeout(timer);
  }

  const settled = await Promise.all(
    tokens.map(async (t) => ({
      address: t.address.toLowerCase(),
      supply: await fetchEvmTotalSupply(chainId, t.address, t.decimals),
    })),
  );
  for (const s of settled) {
    if (s.supply !== null) results.set(s.address, s.supply);
  }
  return results;
}

export async function checkEvmRpcHealth(
  chainId: ChainId,
): Promise<{ ok: boolean; latencyMs: number | null; detail: string }> {
  const rpcUrl = EVM_RPC_URLS[chainId];
  if (!rpcUrl) {
    return { ok: false, latencyMs: null, detail: 'No RPC URL configured' };
  }

  const start = Date.now();
  const blockHex = await jsonRpcCall(rpcUrl, 'eth_blockNumber', []);
  const latencyMs = Date.now() - start;

  if (!blockHex) {
    return { ok: false, latencyMs: null, detail: 'RPC unreachable or timed out' };
  }

  const blockNum = Number(BigInt(blockHex));
  return { ok: true, latencyMs, detail: `Block #${blockNum.toLocaleString()}` };
}
