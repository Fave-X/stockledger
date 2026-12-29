export interface SimulatedStep {
  stepNum: number;
  clipUsd: number;
  publicBalanceAfter: number;
  copyDriftPct: number;
  baseClipImpactPct: number;
  stepTotalPenaltyPct: number;
  stepExtraUsd: number;
  copyOnlyExtraUsd: number;
}

export interface FiveStepSimulationResult {
  oneShotImpactPct: number | null;
  oneShotExtraUsd: number | null;
  oneShotPoolTooSmall: boolean;
  clipPoolTooSmall: boolean;
  clipUsd: number;
  baseClipImpactPct: number;
  steps: SimulatedStep[];
  fiveStepPublicExtraUsd: number;
  fiveStepPublicPenaltyPct: number;
  copyTradeOnlyLeakUsd: number;
}

export const ORDER_PRESETS = [50_000, 100_000, 250_000, 500_000, 1_000_000];

export const COPY_REACTIONS = [
  { id: '0', label: '0% (pool size impact only)', perStepPct: 0 },
  { id: '1.5', label: '1.5% price jump per step', perStepPct: 1.5 },
  { id: '3', label: '3.0% price jump per step', perStepPct: 3.0 },
] as const;

export function computePoolImpactPct(tradeUsd: number, poolLiquidityUsd: number): number | null {
  if (poolLiquidityUsd < 100 || tradeUsd <= 0) return null;
  const oneSide = poolLiquidityUsd / 2;
  return (tradeUsd / (oneSide + tradeUsd)) * 100;
}

export function simulateFiveStepBuy(
  orderSizeUsd: number,
  topPoolLiquidityUsd: number,
  perStepCopyJumpPct: number,
  stepCount = 5,
): FiveStepSimulationResult {
  const safeSteps = Math.max(1, Math.floor(stepCount));
  const oneShotImpactPct = computePoolImpactPct(orderSizeUsd, topPoolLiquidityUsd);
  const oneShotExtraUsd =
    oneShotImpactPct !== null ? (oneShotImpactPct / 100) * orderSizeUsd : null;

  const clipUsd = orderSizeUsd / safeSteps;
  const baseClipImpactPct = computePoolImpactPct(clipUsd, topPoolLiquidityUsd) ?? 0;

  const oneShotPoolTooSmall = orderSizeUsd > topPoolLiquidityUsd;
  const clipPoolTooSmall = clipUsd > topPoolLiquidityUsd / 2;

  const steps: SimulatedStep[] = Array.from({ length: safeSteps }, (_, idx) => {
    const stepNum = idx + 1;
    const publicBalanceAfter = clipUsd * stepNum;
    const copyDriftPct = stepNum === 1 ? 0 : perStepCopyJumpPct * (stepNum - 1);
    const retainedFraction =
      (1 - baseClipImpactPct / 100) * (1 / (1 + copyDriftPct / 100));
    const stepTotalPenaltyPct = Math.min(99.99, (1 - retainedFraction) * 100);
    const stepExtraUsd = (stepTotalPenaltyPct / 100) * clipUsd;
    const copyOnlyLostFraction = 1 - 1 / (1 + copyDriftPct / 100);
    return {
      stepNum,
      clipUsd,
      publicBalanceAfter,
      copyDriftPct,
      baseClipImpactPct,
      stepTotalPenaltyPct,
      stepExtraUsd,
      copyOnlyExtraUsd: copyOnlyLostFraction * clipUsd,
    };
  });

  const fiveStepPublicExtraUsd = steps.reduce((acc, s) => acc + s.stepExtraUsd, 0);
  const fiveStepPublicPenaltyPct =
    orderSizeUsd > 0 ? (fiveStepPublicExtraUsd / orderSizeUsd) * 100 : 0;
  const copyTradeOnlyLeakUsd = steps.reduce((acc, s) => acc + s.copyOnlyExtraUsd, 0);

  return {
    oneShotImpactPct,
    oneShotExtraUsd,
    oneShotPoolTooSmall,
    clipPoolTooSmall,
    clipUsd,
    baseClipImpactPct,
    steps,
    fiveStepPublicExtraUsd,
    fiveStepPublicPenaltyPct,
    copyTradeOnlyLeakUsd,
  };
}

/**
 * Filter outlier pool prices above 3x or below 0.33x of the median pool price.
 */
export function filterOutlierPools<T extends { priceUsd: number }>(pools: T[]): T[] {
  const valid = pools.filter((p) => Number.isFinite(p.priceUsd) && p.priceUsd > 0);
  if (valid.length <= 1) return valid;
  const sorted = [...valid].sort((a, b) => a.priceUsd - b.priceUsd);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid].priceUsd
      : (sorted[mid - 1].priceUsd + sorted[mid].priceUsd) / 2;
  if (median <= 0) return valid;
  return valid.filter((p) => p.priceUsd <= median * 3 && p.priceUsd >= median / 3);
}

export function formatRelativeAge(updatedAtSec: number, nowSec = Math.floor(Date.now() / 1000)): string {
  if (!Number.isFinite(updatedAtSec) || updatedAtSec <= 0) return 'Unknown';
  const delta = Math.max(0, nowSec - updatedAtSec);
  if (delta < 60) return 'just now';
  if (delta < 3600) {
    const mins = Math.floor(delta / 60);
    return `${mins} min ago`;
  }
  if (delta < 86_400) {
    const hrs = Math.floor(delta / 3600);
    return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  }
  const days = Math.floor(delta / 86_400);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}
