import type {
  ActivityRegime,
  DexPool,
  TransferModel,
} from '../../shared/types.js';

export interface ClassifiedMetrics {
  turnoverRatio: number;
  liquidityDepthRatio: number;
  estSlippage50kPct: number | null;
  activityRegime: ActivityRegime;
  diagnosticSummary: string;
}

export function classifyActivityRegime(params: {
  symbol: string;
  chainName: string;
  issuedValueUsd: number;
  volume24hUsd: number;
  liquidityUsd: number;
  pools: DexPool[];
  transferModel: TransferModel;
}): ClassifiedMetrics {
  const {
    symbol,
    chainName,
    issuedValueUsd,
    volume24hUsd,
    liquidityUsd,
    pools,
    transferModel,
  } = params;

  const turnoverRatio = issuedValueUsd > 0 ? volume24hUsd / issuedValueUsd : 0;
  const liquidityDepthRatio = issuedValueUsd > 0 ? liquidityUsd / issuedValueUsd : 0;

  const topPoolLiqUsd = pools.length > 0 ? pools[0].liquidityUsd : liquidityUsd;
  let estSlippage50kPct: number | null = null;
  if (topPoolLiqUsd >= 1000) {
    // Constant-product x*y=k single-sided depth approximation: impact ~ trade / (poolLiquidity / 2)
    estSlippage50kPct = Math.min(99.9, (50000 / (topPoolLiqUsd / 2)) * 100);
  }

  let activityRegime: ActivityRegime;
  let diagnosticSummary: string;

  if (transferModel === 'kyc-gated' && liquidityUsd < 5000) {
    activityRegime = 'dormant';
    diagnosticSummary = `${symbol} on ${chainName} enforces wallet-level KYC whitelisting, so supply circulates through issuer orderbooks rather than public AMM pools.`;
  } else if (turnoverRatio >= 0.03 && liquidityUsd >= 150000) {
    activityRegime = 'active-trading';
    const topDex = pools[0]?.dexId ? ` led by ${pools[0].dexId}` : '';
    diagnosticSummary = `Active secondary turnover (${(turnoverRatio * 100).toFixed(1)}% daily) backed by meaningful on-chain depth${topDex}.`;
  } else if (turnoverRatio >= 0.03 && liquidityUsd < 150000) {
    activityRegime = 'thin-depth';
    diagnosticSummary = `High relative turnover (${(turnoverRatio * 100).toFixed(1)}%/day) on thin pool depth — larger orders face elevated price impact.`;
  } else if (liquidityUsd >= 75000 && turnoverRatio >= 0.002) {
    activityRegime = 'liquid-quiet';
    diagnosticSummary = `Pool depth exists ($${Math.round(liquidityUsd / 1000)}K), but daily DEX turnover is modest (${(turnoverRatio * 100).toFixed(2)}%) — most supply sits in wallets.`;
  } else if (liquidityUsd >= 75000 && turnoverRatio < 0.002) {
    activityRegime = 'liquid-quiet';
    diagnosticSummary = `Substantial supply and idle LP depth on ${chainName}, with minimal daily secondary trading (<0.2% turnover).`;
  } else if (volume24hUsd > 0 && liquidityUsd < 75000) {
    activityRegime = 'thin-depth';
    diagnosticSummary = `Trading occurs on shallow DEX liquidity (<$75K), creating high slippage for institutional-sized trades.`;
  } else {
    activityRegime = 'dormant';
    diagnosticSummary = `Issued supply on ${chainName} is largely static in wallets with negligible public DEX liquidity or volume.`;
  }

  return {
    turnoverRatio,
    liquidityDepthRatio,
    estSlippage50kPct,
    activityRegime,
    diagnosticSummary,
  };
}
