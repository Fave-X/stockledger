export const SOLANA_RPC_URL = 'https://api.mainnet-beta.solana.com';
const RPC_TIMEOUT_MS = 6000;

export async function fetchSolanaTokenSupply(mintAddress: string): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);

  try {
    const res = await fetch(SOLANA_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTokenSupply',
        params: [mintAddress],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: {
        value?: {
          uiAmount?: number | null;
          uiAmountString?: string;
        };
      };
      error?: unknown;
    };

    if (json.error || !json.result?.value) return null;
    const uiAmount = json.result.value.uiAmount;
    if (typeof uiAmount === 'number' && Number.isFinite(uiAmount)) {
      return uiAmount;
    }
    if (json.result.value.uiAmountString) {
      const parsed = Number(json.result.value.uiAmountString);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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
