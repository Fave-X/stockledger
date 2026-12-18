import type { AdapterHealthResponse, OverviewResponse, TokenMetrics } from '../../shared/types.ts';

export async function fetchOverview(forceRefresh = false): Promise<OverviewResponse> {
  const url = forceRefresh ? '/api/overview?refresh=1' : '/api/overview';
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch overview (${res.status})`);
  }
  return (await res.json()) as OverviewResponse;
}

export async function fetchTokenDetail(
  id: string,
): Promise<{ token: TokenMetrics; siblings: TokenMetrics[] }> {
  const res = await fetch(`/api/stocks/${encodeURIComponent(id)}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch token ${id} (${res.status})`);
  }
  return (await res.json()) as { token: TokenMetrics; siblings: TokenMetrics[] };
}

export async function fetchAdapterHealth(): Promise<AdapterHealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`Failed to fetch adapter health (${res.status})`);
  }
  return (await res.json()) as AdapterHealthResponse;
}
