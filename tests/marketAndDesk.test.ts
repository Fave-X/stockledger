import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePoolImpactPct,
  filterOutlierPools,
  formatRelativeAge,
  simulateFiveStepBuy,
} from '../src/lib/leakSimulator.ts';
import {
  CONTRACTS,
  MAX_SAFE_BUDGET_USD,
  VERIFIED_LIVE_EVIDENCE,
  shortHex,
  validatePlanInputs,
} from '../src/lib/confidentialDesk.ts';
import { TOKEN_REGISTRY } from '../shared/registry.ts';

describe('Five-step public vs. private cost simulator', () => {
  it('returns null impact for tiny or zero liquidity pools', () => {
    assert.equal(computePoolImpactPct(10_000, 50), null);
    assert.equal(computePoolImpactPct(0, 100_000), null);
    assert.equal(computePoolImpactPct(-500, 100_000), null);
  });

  it('computes realistic constant-product one-side impact', () => {
    // $50K buy into $100K pool ($50K one side) => 50K / (50K + 50K) = 50%
    assert.equal(computePoolImpactPct(50_000, 100_000), 50);
  });

  it('produces monotonically rising public balance across 5 steps', () => {
    const res = simulateFiveStepBuy(250_000, 1_000_000, 1.5, 5);
    assert.equal(res.steps.length, 5);
    assert.equal(res.clipUsd, 50_000);
    assert.deepEqual(
      res.steps.map((s) => s.publicBalanceAfter),
      [50_000, 100_000, 150_000, 200_000, 250_000],
    );
    assert.equal(res.steps[0].copyDriftPct, 0);
    assert.ok(res.steps[4].copyDriftPct > res.steps[1].copyDriftPct);
  });

  it('attributes zero copy-trade leak when copy reaction is 0%', () => {
    const res = simulateFiveStepBuy(100_000, 2_000_000, 0, 5);
    assert.equal(res.copyTradeOnlyLeakUsd, 0);
    assert.ok(res.fiveStepPublicExtraUsd > 0);
  });

  it('increases total penalty when copycats bid up price faster', () => {
    const calm = simulateFiveStepBuy(250_000, 2_000_000, 0, 5);
    const moderate = simulateFiveStepBuy(250_000, 2_000_000, 1.5, 5);
    const aggressive = simulateFiveStepBuy(250_000, 2_000_000, 3.0, 5);
    assert.ok(moderate.fiveStepPublicExtraUsd > calm.fiveStepPublicExtraUsd);
    assert.ok(aggressive.fiveStepPublicExtraUsd > moderate.fiveStepPublicExtraUsd);
  });

  it('flags pools that are too small for one-shot or sliced buys', () => {
    const tiny = simulateFiveStepBuy(250_000, 2_300, 1.5, 5);
    assert.equal(tiny.oneShotPoolTooSmall, true);
    assert.equal(tiny.clipPoolTooSmall, true);

    const deep = simulateFiveStepBuy(100_000, 2_000_000, 1.5, 5);
    assert.equal(deep.oneShotPoolTooSmall, false);
    assert.equal(deep.clipPoolTooSmall, false);
  });
});

describe('Pool outlier filtering & relative timestamps', () => {
  it('filters out broken >3x and <0.33x anomaly pool quotes', () => {
    const filtered = filterOutlierPools([
      { priceUsd: 140.1 },
      { priceUsd: 141.0 },
      { priceUsd: 140.5 },
      { priceUsd: 1688.0 }, // broken >3x pool
      { priceUsd: 12.0 }, // broken <0.33x pool
    ]);
    assert.equal(filtered.length, 3);
    assert.ok(filtered.every((p) => p.priceUsd >= 140 && p.priceUsd <= 141));
  });

  it('formats relative timestamps in plain English', () => {
    const now = 1_700_000_000;
    assert.equal(formatRelativeAge(now - 20, now), 'just now');
    assert.equal(formatRelativeAge(now - 300, now), '5 min ago');
    assert.equal(formatRelativeAge(now - 3600, now), '1 hr ago');
    assert.equal(formatRelativeAge(now - 7200, now), '2 hrs ago');
    assert.equal(formatRelativeAge(now - 172_800, now), '2 days ago');
  });
});

describe('Contract registry & live Chain 97 evidence invariants', () => {
  it('pins all BNB flagship tokens strictly by valid 0x addresses', () => {
    const bnbTokens = TOKEN_REGISTRY.filter((d) => d.chainId === 'bnb');
    assert.ok(bnbTokens.length >= 10);
    for (const token of bnbTokens) {
      assert.match(token.address, /^0x[0-9a-fA-F]{40}$/);
    }
  });

  it('shortens hex strings cleanly for UI receipts', () => {
    assert.equal(shortHex('0xdc3266b43A87381189142C2436494C0826d93179'), '0xdc32…3179');
    assert.equal(shortHex('0x1234', 6, 4), '0x1234');
  });

  it('keeps all 4 Sourcify contracts exact_match with valid addresses', () => {
    assert.equal(VERIFIED_LIVE_EVIDENCE.sourcify.length, 4);
    for (const entry of VERIFIED_LIVE_EVIDENCE.sourcify) {
      assert.match(entry.address, /^0x[0-9a-fA-F]{40}$/);
      assert.equal(entry.status, 'exact_match');
    }
    assert.equal(VERIFIED_LIVE_EVIDENCE.sourcify[3].address, CONTRACTS.ACCUMULATION_VAULT);
  });

  it('proves identical logs, 0-gas diff on Step 2 vs 3, live drift skip, and 6/6 ACL', () => {
    const clips = VERIFIED_LIVE_EVIDENCE.clips;
    assert.equal(clips.length, 3);
    assert.equal(clips[0].logCount, clips[1].logCount);
    assert.equal(clips[1].logCount, clips[2].logCount);
    assert.equal(clips[1].gasUsed, clips[2].gasUsed);
    assert.match(VERIFIED_LIVE_EVIDENCE.priceDriftProof.txHash, /^0x[0-9a-fA-F]{64}$/);
    assert.equal(VERIFIED_LIVE_EVIDENCE.priceDriftProof.logCount, clips[0].logCount);
    assert.equal(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.permittedCount, 6);
    assert.equal(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.refusedCount, 6);
    assert.equal(VERIFIED_LIVE_EVIDENCE.threeWalletAclProof.rotatedHandleCount, 7);
    assert.equal(VERIFIED_LIVE_EVIDENCE.foundry.passed, 24);
    assert.equal(VERIFIED_LIVE_EVIDENCE.foundry.failed, 0);
  });

  it('validates plan budget bounds and rejects invalid inputs clearly', () => {
    assert.equal(
      validatePlanInputs({ targetUsd: '25000', perClipCapUsd: '15000', maxDeviationPct: '2.0' }),
      null,
    );
    assert.match(
      validatePlanInputs({ targetUsd: '0', perClipCapUsd: '100', maxDeviationPct: '2' }) ?? '',
      /positive/i,
    );
    assert.match(
      validatePlanInputs({
        targetUsd: String(MAX_SAFE_BUDGET_USD + 1),
        perClipCapUsd: '1000',
        maxDeviationPct: '2',
      }) ?? '',
      /100,000,000/,
    );
    assert.match(
      validatePlanInputs({ targetUsd: '10000', perClipCapUsd: '15000', maxDeviationPct: '2' }) ?? '',
      /higher than/i,
    );
    assert.match(
      validatePlanInputs({ targetUsd: '25000', perClipCapUsd: '10000', maxDeviationPct: '75' }) ?? '',
      /0% and 50%/,
    );
  });
});
