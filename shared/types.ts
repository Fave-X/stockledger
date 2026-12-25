export type ChainId =
  | 'bnb'
  | 'solana'
  | 'ethereum'
  | 'arbitrum'
  | 'base'
  | 'gnosis'
  | 'avalanche';

export type IssuerId =
  | 'bstocks'
  | 'xstocks'
  | 'backed'
  | 'ondo'
  | 'dinari'
  | 'prestocks';

export type TransferModel = 'permissionless' | 'kyc-gated' | 'hybrid';

export type ActivityRegime =
  | 'active-trading'
  | 'liquid-quiet'
  | 'thin-depth'
  | 'dormant';

export type DataSourceStatus = 'live' | 'partial' | 'snapshot';

export interface DexPool {
  dexId: string;
  pairAddress: string;
  quoteSymbol: string;
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  txns24h: {
    buys: number;
    sells: number;
  };
  url: string;
}

export interface TokenRegistryEntry {
  id: string;
  symbol: string;
  name: string;
  underlyingTicker: string;
  underlyingName: string;
  assetClass: 'Equity' | 'ETF' | 'Pre-IPO';
  issuerId: IssuerId;
  issuerName: string;
  chainId: ChainId;
  chainName: string;
  address: string;
  dexScreenerChain: string;
  decimals: number;
  transferModel: TransferModel;
  explorerUrl: string;
  logo?: string;
  notes: string;
  unitModel?: '1:1-share' | 'custom-unit';
  unitNote?: string;
  searchAliases?: string[];
  tradFiSymbol?: string;
}

export interface TokenMetrics extends TokenRegistryEntry {
  totalSupply: number;
  priceUsd: number;
  priceSource?: 'dex' | 'tradfi-ref' | 'snapshot';
  tradFiPriceUsd: number | null;
  spreadBps: number | null;
  tradFiMarketState: string | null;
  issuedValueUsd: number;
  volume24hUsd: number;
  liquidityUsd: number;
  txns24h: {
    buys: number;
    sells: number;
  };
  turnoverRatio: number;
  liquidityDepthRatio: number;
  estSlippage50kPct: number | null;
  activityRegime: ActivityRegime;
  diagnosticSummary: string;
  pools: DexPool[];
  dataSource: DataSourceStatus;
  supplySource: 'rpc' | 'snapshot';
  marketSource: 'dexscreener' | 'snapshot';
  lastUpdated: string;
}

export interface ChainBreakdown {
  chainId: ChainId;
  chainName: string;
  tokenCount: number;
  issuedValueUsd: number;
  volume24hUsd: number;
  liquidityUsd: number;
  supplySharePct: number;
  volumeSharePct: number;
}

export interface IssuerBreakdown {
  issuerId: IssuerId;
  issuerName: string;
  transferModel: TransferModel;
  tokenCount: number;
  issuedValueUsd: number;
  volume24hUsd: number;
  liquidityUsd: number;
  supplySharePct: number;
  volumeSharePct: number;
}

export interface UnderlyingGroup {
  underlyingTicker: string;
  underlyingName: string;
  assetClass: 'Equity' | 'ETF' | 'Pre-IPO';
  totalIssuedValueUsd: number;
  totalVolume24hUsd: number;
  totalLiquidityUsd: number;
  turnoverRatio: number;
  deployments: TokenMetrics[];
}

export interface OverviewSummary {
  totalDeployments: number;
  uniqueUnderlyings: number;
  activeChains: number;
  totalIssuedValueUsd: number;
  totalVolume24hUsd: number;
  totalLiquidityUsd: number;
  aggregateTurnoverPct: number;
  aggregateDepthPct: number;
  dormantSupplySharePct: number;
  dormantSupplyValueUsd: number;
  liveCount: number;
  partialCount: number;
  snapshotCount: number;
}

export interface OverviewResponse {
  summary: OverviewSummary;
  tokens: TokenMetrics[];
  byChain: ChainBreakdown[];
  byIssuer: IssuerBreakdown[];
  byUnderlying: UnderlyingGroup[];
  lastUpdated: string;
  cacheHit: boolean;
}

export interface AdapterHealthItem {
  id: string;
  name: string;
  kind: 'evm-rpc' | 'solana-rpc' | 'dex-api' | 'catalog-api' | 'tradfi-quotes';
  endpoint: string;
  status: 'ok' | 'degraded' | 'unavailable';
  latencyMs: number | null;
  detail: string;
}

export interface AdapterHealthResponse {
  overall: 'healthy' | 'degraded';
  checkedAt: string;
  adapters: AdapterHealthItem[];
}
