# StockLedger Confidential — Threat Model & Honest Limits

This document explains in plain English what StockLedger Confidential keeps hidden, what stays public on the BNB receipt page, which attack risks are fixed inside our contracts, and where real-world limits still apply.

For the machine-readable field-by-field list matching every contract variable, see [`visibility.json`](visibility.json).

---

## 1. The One-Line Privacy Rule

> **Private submission routes hide a single trade until it lands. They do not hide your growing position afterwards. Encrypted math computes on persistent hidden state.**

Free private submission routes on BNB Chain (such as 48 Club, PancakeSwap Private RPC, Merkle Free BSC Private RPC, BlockRazor, and bloXroute Protect) already protect a single swap while it waits to be included. They do **not** protect a buyer who has to split a `$100K–$2M` stock purchase across days inside shallow pools (in our repeatable pool census of 475 unique pools, `66.3%` are tiny/inactive dust and the median pool holds `$3,469`). Without locked on-chain balances and rules, every completed step exposes the buyer's growing balance and invites copy-traders to bid up steps 2 through 10.

---

## 2. Exact Visibility Table

Every field in [`visibility.json`](visibility.json) falls into one of two buckets:

| Data Field | Public on BscScan? | Encrypted? | Who Can Read It |
|---|---:|---:|---|
| Buyer wallet address, vault address, block timestamp | Yes | No | Public (supports screening / compliance checks) |
| Stock token (`cNVDAB`), step counter (`clipSeq`), active flag | Yes | No | Public |
| Starting & live reference price from `StockPriceOracle` | Yes | No | Public (practice price board synced from StockLedger) |
| Current auditor address & expiry time | Yes | No | Public (clears to zero address after revoke) |
| Total hidden budget (`targetBudget`) | No (scrambled code) | Yes (`euint64`) | Plan owner & active auditor only; rotated on revoke |
| Max per buying step (`perClipCap`) | No (scrambled code) | Yes (`euint64`) | Plan owner & active auditor only; rotated on revoke |
| Max price rise allowed (`maxDeviationBps`) | No (scrambled code) | Yes (`euint64`) | Plan owner & active auditor only; rotated on revoke |
| Running spent total (`reportedSpend`) | No (scrambled code) | Yes (`euint64`) | Plan owner & active auditor only; rotated on revoke |
| Internal random offset & salted totals (`spendSalt`, `saltedTargetBudget`, `saltedAccumulatedSpend`) | No | Yes (`euint64`) | Contract internal math only (no wallet can read) |
| Latest step result (`lastClipUsdc`, `lastClipShares`, `lastClipFilled`) | No (scrambled code) | Yes (`euint64` / `ebool`) | Plan owner & active auditor only; rotated on revoke |
| Locked token balances (`cUSDCMock`, `cNVDAB`) | No (scrambled code) | Yes (`euint64`) | Token holder only (signed permission required) |
| Wrapping regular tokens in / unwrapping back out | **Yes (amount shown once)** | No | Public boundary event (see Section 4) |

---

## 3. Concrete Security Protections Built Into the Contracts

| Threat / Failure Mode | What Breaks If Ignored | How Our Code Fixes It | File & Line Reference |
|---|---|---|---|
| **Fake price spoof by caller** | Passing a market price from the website lets a stolen wallet submit `$0` or a huge number to force hidden rules to trigger. | `executeClip` never accepts a price input. It always reads from the on-chain `StockPriceOracle` contract (with freshness checking against `maxStaleness`). | [`StockPriceOracle.sol`](contracts/src/StockPriceOracle.sol), [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) |
| **Leaking buys vs. skips via `if` branches or errors** | Reverting or skipping a transfer when a limit is hit produces lower fees and fewer receipt lines — telling watchers the plan hit its hidden limit. | Every step computes a hidden `canFill` answer, sets amounts to `0` when skipped, and executes both token legs unconditionally. Live V2 proof: Step 2 (buy) and Step 3 (silent skip) both emit `74` receipt lines with **`0` gas difference** (`1,743,267` each). | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) (`_evaluateClip`, `_settleLegs`) |
| **Cold-slot fee leak on Step 1** | Opening a brand-new balance or slot costs extra gas on the first write, making Step 1 look obviously different from later steps. | `createProgram` calls `_warmTokenSlots(msg.sender)` with a hidden `0` transfer on both `cUSDCMock` and `cNVDAB`, warming slots before Step 1 runs. | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) (`_warmTokenSlots`) |
| **Deterministic code-hash collision** | Because privacy codes are generated deterministically, adding a transfer to a raw `0` accumulator can produce the exact same code hash as a token balance update — revealing hidden state. | Each plan generates a non-zero random 32-bit `spendSalt` offset (`1` to `2^32`). Internal checks compare `saltedAccumulatedSpend + clipUsdc <= saltedTargetBudget`, avoiding raw-zero collisions. | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) (`_initProgramCiphertexts`) |
| **Math overflow & encrypted divisor limits** | Zama division only accepts public divisors, and multiplying 6-decimal dollars by `1,000,000` can overflow `uint64`. | Division uses the public oracle price (`uint128(oraclePrice6)`), intermediate math widens to `euint128`, budgets are capped at `MAX_SAFE_BUDGET` (`$100M`), and `fits` checks prevent wrap-around. | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) (`_computeSharesSafe`) |
| **One-sided settlement / Desk shortfall (buyer pays for zero shares)** | Because `ERC7984` never reverts on low balance, pulling buyer dollars before checking Desk stock could let a buyer lose `cUSDCMock` and get `0` shares if Desk runs dry. | V2 holds wrapped `cNVDAB` directly inside the vault (`deskInventoryReady()`), checks `shares <= vaultStockBal` inside encrypted math *before* moving buyer dollars, gates share release on `FHE.eq(actualUsdc, execUsdc)`, and lets Desk reclaim unused inventory via `withdrawDeskInventory`. Verified by `test_InsufficientDeskInventory_AtomicNoBuyerLoss`. | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) (`_evaluateClip`, `_settleLegs`, `withdrawDeskInventory`) |
| **Revoked auditor reading future updates** | Simply clearing `p.auditor = address(0)` leaves the auditor permitted on existing on-chain handles. | `revokeAuditor` clears the auditor and rotates all 7 user-facing codes (`+ 0` / `xor false`), re-granting only the vault and owner so future reads and updates are blocked. | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) (`revokeAuditor`) |

---

## 4. Mandatory Honest Limitations

We disclose every real limitation openly — both here and on the app's **Confidential Desk** screen:

1. **Public wallet & timing metadata:**
   Wallet addresses, stock symbol (`cNVDAB`), block timestamps, total plan counts, and step counters stay public. Anyone can see *that* a wallet sent a step to the vault; they cannot see *how large* it was, *what the budget/limit is*, or *whether it actually bought shares*.

2. **Wrap & unwrap boundary leak:**
   Standard `ERC7984ERC20Wrapper` (`wrap` and `unwrap`) moves regular public tokens into or out of the locked wrapper. That move publishes the exact wrapped or unwrapped amount once on the public receipt page. Privacy strictly protects balances and step execution **after** tokens are already locked inside the wrapper.

3. **Partial revocability of past handles:**
   Once a wallet was allowed via `FHE.allow` on a specific historical encrypted code, that permanent on-chain grant cannot be erased — and numbers an auditor already unlocked before revocation cannot be un-seen. Calling `revokeAuditor` rotates all 7 live handles so the revoked auditor is blocked from reading any new state or future step updates. Owners who want to halt off-chain re-decryption signatures issued earlier should also call Zama's `ACL.invalidateDecryptionSignaturesBefore` or `revokeDelegationForUserDecryption`.

4. **Two-step asynchronous unwrap:**
   Turning locked `cNVDAB` or `cUSDCMock` back into regular public tokens requires two steps: requesting the unwrap on-chain, waiting for Zama's unlock server to sign the public release amount, and claiming the regular tokens. Because that wait depends on live server latency, the website UI focuses on the main 3-step private buying flow, while wrap/unlock and transfer mechanics are verified in our automated tests and live scripts.

5. **Real BNB `bStocks` dividend & split multiplier (BEP-677):**
   Live BNB Chain `bStocks` (`NVDAB`, `TSLAB`, `GOOGLB`, `AAPLB`, `SPCXB`) track dividends and stock splits with an on-chain share multiplier (`Tokens × Multiplier = Shares Owned`). Wrapping a live multiplier token inside a fixed 1:1 `ERC7984ERC20Wrapper` would slowly drift out of sync whenever the multiplier updates. For this practice network demo, we intentionally deploy a clean non-multiplier 6-decimal `MockNVDAB`. A real-money mainnet deployment **must** wrap `bStocks` with a multiplier-aware wrapper.

6. **Testnet practice mocks:**
   `MockNVDAB`, `USDCMock`, `cUSDCMock`, the pre-funded practice `Desk` wallet (`50,000 cNVDAB`), and `StockPriceOracle` are practice components on BNB Chain Testnet (Chain ID 97). Prices are synced from public StockLedger feeds rather than signed mainnet price streams (Chainlink Data Streams or Pyth).

7. **Inherited underlying issuer freeze risk:**
   Confidential wrappers still sit on top of regulated underlying tokens. If the underlying token issuer freezes the wrapper's pooled reserve, withdrawals pause. For example, in May 2026 Circle froze roughly **`$12.6M`** inside Zama's pooled confidential USDC contract under a court order. Confidentiality hides trading plans and balances from market competitors; it does not override legal controls enforced by the underlying stock or dollar issuer.

---

## 5. Additional Operational & Market-Data Risks

- **Clock-skew errors on browser/server unlocks:** If a user's computer clock runs slightly ahead of `https://relayer.testnet.zama.org`, immediate unlock requests can fail validation (`requestValidity`). Both our Node verification scripts and browser client (`decryptWithClockSkewRetry` in [`src/lib/confidentialDesk.ts`](src/lib/confidentialDesk.ts)) handle this cleanly by pausing briefly and retrying once.
- **Public market-data anomalies:** Some third-party liquidity pools report broken or wildly mispriced quotes (for example, a `$1,688` anomaly pool on `NVDAB` in our census). [`server/adapters/dexScreener.ts`](server/adapters/dexScreener.ts) pins official BNB Chain stocks strictly by exact contract address (never ticker letters alone) and excludes pools priced above `3×` or below `0.33×` of the median venue price.
