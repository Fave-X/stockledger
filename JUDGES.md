# StockLedger Confidential — 2-Minute Judge Guide

Track: **Zama — Confidential Onchain Finance** (BNB Chain Privacy Hackathon)  
Network: **BNB Smart Chain Testnet (Chain ID 97)**  
Live App (works with **zero wallet**): [https://stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app)  
AI Reviewer Full Docs: [https://stockledger-tracker.vercel.app/llms-full.txt](https://stockledger-tracker.vercel.app/llms-full.txt) ([`llms.txt`](https://stockledger-tracker.vercel.app/llms.txt) index)

> **Why this cannot exist without encrypted math:** Free private submission routes hide a single swap until it lands. They do **not** hide your growing position afterwards. StockLedger keeps your multi-step stock buying budget, per-step cap, price rule, running total, and buy-vs-skip result locked across every step on-chain.

---

## 1. Zama 5-Criterion Rubric Map

| Criterion | Direct Evidence | Where to Look |
|---|---|---|
| **Use Case (Value & Necessity)** | Shallow pools (`66.3%` tiny/inactive, `$3,469` median) force multi-step buys; private submission routes stop hiding balances after Step 1 settles | **BNB Stock Pools** tab & [`THREAT-MODEL.md`](THREAT-MODEL.md) |
| **Confidentiality Design** | Hidden budget, per-step cap, price drift rule, salted running totals, atomic Desk inventory check, branchless `FHE.select` dual-leg transfers (`74` logs each, **`0` gas diff** on Step 2 vs. Step 3), and `7/7` handle rotation on revoke | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) & [`visibility.json`](visibility.json) |
| **Functionality** | Live on BNB Smart Chain Testnet (Chain ID 97), `4/4` Sourcify `exact_match`, V2 Plan `#1` 3-step & Plan `#2` `+3.00%` price-rise skip receipts, `6/6` allowed / `6/6` refused live 3-wallet ACL test, **1-click live Chain 97 RPC receipt verifier + ciphertext inspector** | Sections 2–5 below & **Proofs & Limits** tab |
| **User Experience (UX)** | Opens directly on **Private Buy** with focused 3-tab menu (`Market Explorer` collapsible), honest 4-prompt setup copy, encryption progress indicator, **shareable PNG Proof Receipt Card**, and zero-wallet proofs in **Proofs & Limits** | [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) |
| **Mainnet Readiness** | `ZamaMultiChainConfig` (Chain ID 56 ready), `24/24` Foundry tests (incl. 2 fuzz suites), `13/13` frontend tests, HCU benchmarks, atomic vault-held Desk inventory, 30-day live Yahoo Finance oracle sync, `BEP-677` multiplier note, Circle May 2026 freeze precedent | Section 6 below & [`THREAT-MODEL.md`](THREAT-MODEL.md) |

---

## 2. Fastest Path (No Wallet, 60 Seconds)

1. Open [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app). It opens directly on **Private Buy** (ready to connect a wallet and test all 3 steps immediately, with optional Auditor & Access Test tucked under *More options*).
2. Click **Proofs & Limits** in the left menu (or the button at the bottom of **Private Buy**). No wallet is required.
3. On the **Zero-Leak Blind Verification Card**, note it defaults to **Public Chain View (Blind)** — real users never publish receipts, so amounts and outcomes show **`HIDDEN`**. Click **Verify Live on Chain 97** to query BNB Testnet directly (`eth_getTransactionReceipt`) and verify **`0` gas diff**, **`74` logs each**, and the live block number. Toggle **Reveal Owner's Test Key (Benchmark Plan #1)** to confirm Step 2 bought `$10,000` while Step 3 quietly skipped at `$0`, or click **Inspect Live Handles** to read all `7` scrambled 32-byte codes directly from Chain 97.
4. Check **Live Chain Readout (Chain 97)**: it reads Chain 97 directly (`feeds` + `maxStaleness` + `deskInventoryReady`) for the live Yahoo Finance `NVDAb` reference price (`$140.235`, `Fresh`), total plan count, Seller Desk status (`Funded & Atomic`, held inside the V2 vault), and `4 / 4 exact match` Sourcify status.
5. Inspect **Live 3-Step Proof** (V2 Plan `#1` real BscScan receipts: Steps 1 & 2 bought shares, Step 3 silently skipped — Step 2 & Step 3 both emitted **`74` receipt lines with `0` gas diff**), **Live Price-Rise Guard Proof** (Plan `#2`: `+3.00%` oracle jump above hidden `2.00%` cap → silent `$0` skip, `74` logs), **How StockLedger Compares**, **Who Can Read Locked Numbers** (`6/6 permitted · 6/6 refused`, `7/7` handles rotated), **Privacy Compute Cost vs. Network Limits**, **Verified Contracts**, and **Honest Limits**.
6. Click **BNB Stock Pools** in the left menu to see all `10` address-pinned official BNB Chain stocks, the 5-step public vs. private cost calculator, and the expandable `475`-pool census (`66.3%` tiny/inactive dust, `$3,469` median pool depth).

---

## 3. Verified Chain 97 Contracts (Sourcify Exact Match)

| Contract | Role | Address (BscScan) | Sourcify Job ID |
|---|---|---|---|
| `ConfidentialAccumulationProgram` (V2) | Multi-clip hidden buying vault (atomic Desk inventory) | [`0xdc3266b4...93179`](https://testnet.bscscan.com/address/0xdc3266b43A87381189142C2436494C0826d93179) | `8135cfd6-980c-434c-b92b-ba64fcad9d75` (`exact_match`) |
| `StockPriceOracle` | Practice reference price board | [`0xA14F5315...956a44`](https://testnet.bscscan.com/address/0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44) | `6af911b1-5ca2-4909-bc81-ebda7955501f` (`exact_match`) |
| `ConfidentialNVDAB` (`cNVDAB`) | OpenZeppelin `ERC7984ERC20Wrapper` (6 dec) | [`0x5bFe4098...49B73D`](https://testnet.bscscan.com/address/0x5bFe4098da470978D7558Bf80c61DA51CA49B73D) | `e3ad32fb-f2a9-4601-9c8c-b0e2f2958d83` (`exact_match`) |
| `MockNVDAB` (`mNVDAB`) | Clean non-multiplier 6-dec stock mock | [`0x076548Bd...1Cd03`](https://testnet.bscscan.com/address/0x076548BdcB7036D192F9BD54b70A80e362B1Cd03) | `2cae0853-c796-40fd-8a86-dc39e7de70db` (`exact_match`) |
| `cUSDCMock` (Zama Official) | Confidential practice dollars (6 dec) | [`0xbD875FBC...eF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama protocol registry |
| `USDCMock` (Zama Official) | Underlying practice dollar token (6 dec) | [`0xF468c93b...D124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | `underlying()` of `cUSDCMock` |
| Separate Seller `Desk` Wallet | Pre-funded OTC/issuer `cNVDAB` inventory | [`0x7e38e157...4AB6f`](https://testnet.bscscan.com/address/0x7e38e157dDB06deEdb721DBA25A59E17c574AB6f) | Holds real wrapped `cNVDAB` |

---

## 4. Live V2 Identical-Trace Proofs (Plan `#1` Budget Cap + Plan `#2` Price-Rise Guard)

Hidden settings encrypted inside V2 Plan `#1` (`createProgram` tx [`0x8eaf1c...b4cdb`](https://testnet.bscscan.com/tx/0x8eaf1c11f5c4b46f223e274d1082ccabe399f43a7737e4733aa5077d5feb4cdb)): **`$25,000`** total budget · **`$15,000`** max per step · **`2.00%`** max price drift · **`$140.235`** live Yahoo Finance oracle anchor price.

| Plan & Step | Hidden Rule Tested | True Hidden Result | Public Gas | Receipt Logs | Block | BscScan Receipt |
|---|---|---|---:|---:|---:|---|
| Plan `#1` · Step 1 | `$10,000` (`seq=1`) | Bought shares (`$10K / $25K`) | `1,741,255` | `74` | `151347751` | [`0xfe1305...8000f`](https://testnet.bscscan.com/tx/0xfe130550fcfef098313420628b295b46f468a601337af80645f2a233f378000f) |
| Plan `#1` · Step 2 | `$10,000` (`seq=2`) | Bought shares (`$20K / $25K`) | **`1,743,267`** | **`74`** | `151347777` | [`0x0ea034...f7a4b`](https://testnet.bscscan.com/tx/0x0ea034c33a42d36236e582050275093cd48023d75fa7eabb146396ab9d1f7a4b) |
| Plan `#1` · Step 3 | `$10,000` (`seq=3`) | **Silent zero-fill** (over `$25K` cap) | **`1,743,267`** | **`74`** | `151347800` | [`0x08ce81...f3ae4`](https://testnet.bscscan.com/tx/0x08ce8152783e7d292609b04bcbca6319df5bcb1d4117b4276c41e84a95df3ae4) |
| Plan `#2` · Step 1 | Oracle jumped `+3.00%` (`>2.00%` cap) | **Silent zero-fill** (`$0` spent) | `1,741,807` | **`74`** | `151347848` | [`0x2462c0...ab9b8`](https://testnet.bscscan.com/tx/0x2462c0cbea5344d4dd145464de0e2e98ef8dbb6d99d34a7c11699846e82ab9b8) |

- Step 2 (buy) vs. Step 3 (silent skip): **`0` gas difference (exact match)**, identical **`74` logs**.
- Unlocked live balances after Plan `#1` & `#2`: buyer holds **`$60,000` `cUSDCMock`** (started with `$80,000`), **`1,284.080472` `cNVDAB`** (started with `1,141.462724`), Plan `#1` `reportedSpend = $20,000`, Plan `#2` `reportedSpend = $0`.

---

## 5. Live 3-Wallet Access Control Proof (`6/6` Permitted · `6/6` Refused)

Run via [`contracts/script/verify-phase4-3wallet.mjs`](contracts/script/verify-phase4-3wallet.mjs) on Chain 97 (`2026-12-29T18:19:13.834Z`):

- **Wallets:** Buyer `0xBaD325...9A9D` · Auditor `0x9BFD67...6Ea2` · Stranger `0xc74928...f211`
- **Grant Auditor tx:** [`0xe3da31...1e4ce`](https://testnet.bscscan.com/tx/0xe3da31234d8342422a52dfc96d65ec750f2d65ed7faa0916b8f6ecdbcfc1e4ce) (block `151348241`, gas `297,716`)
- **Revoke Auditor & Rotate 7/7 Handles tx:** [`0xea4ec1...9f2c4`](https://testnet.bscscan.com/tx/0xea4ec18f76be2c741dccc1ff92ffe4d935d52ecb6783352b174981bd8069f2c4) (block `151348277`, gas `629,582`)

| Stage | Wallet | Checks | Result |
|---|---|---|---|
| Before grant | Auditor | Read `reportedSpend` | **Blocked** (`NotEntitledError`) — 1/1 |
| Before grant | Stranger | Read `reportedSpend` | **Blocked** (`NotEntitledError`) — 1/1 |
| During active grant | Auditor | Read `targetBudget`, `perClipCap`, `reportedSpend`, `lastClipFilled` | **Allowed** (`25000`, `15000`, `20000`, `false`) — 4/4 |
| During active grant | Stranger | Read `targetBudget`, `reportedSpend` | **Blocked** (`NotEntitledError`) — 2/2 |
| After revoke & 7/7 handle rotation | Buyer | Read rotated `targetBudget`, `reportedSpend` | **Allowed** (`25000`, `20000`) — 2/2 |
| After revoke & 7/7 handle rotation | Revoked Auditor | Read rotated `targetBudget`, `reportedSpend` | **Blocked** (`NotEntitledError`) — 2/2 |

---

## 6. Privacy Compute Cost (HCU) Benchmarks vs. Zama Limits

Measured in Foundry (`contracts/test/ConfidentialAccumulationProgram.t.sol`, `24/24` tests passing incl. 2 fuzz suites):

| Action | Global Cost | Network Cap | Chain Depth | Depth Cap |
|---|---:|---:|---:|---:|
| `createProgram` | `2,033,288` | `20,000,000` | `381,032` | `5,000,000` |
| `executeClip` (fill) | `5,298,352` | `20,000,000` | `3,173,064` | `5,000,000` |
| `executeClip` (skip) | `5,298,352` | `20,000,000` | `3,173,064` | `5,000,000` |
| `grantAuditor` | `0` | `20,000,000` | `0` | `5,000,000` |
| `revokeAuditor` (rotates 7 handles) | `820,032` | `20,000,000` | `133,000` | `5,000,000` |

---

## 7. Hackathon Eligibility, Real vs. Mocked & AI Disclosure

- **Git commit audit (DQ check):** Clean in-window history — oldest `2026-12-18 19:04:42 +0100` (`ad0300c`), **`0` pre-window commits** (hackathon opened Dec 15, 2026 12:00 UTC).
- **Secret safety:** `contracts/.env` is git-ignored and has zero history across all commits (`git log --all --full-history -- "**/.env*"` returns empty).
- **Real vs. practice mock:**
  - *Real:* Chain 97 deployed contracts (`4/4` Sourcify `exact_match`), live Zama unlock server (`relayer.testnet.zama.org`), live Plan `#1` 3-step & Plan `#2` price-drift & 3-wallet receipts, `475`-pool DexScreener/RPC scan, and `10` address-pinned official BNB stocks.
  - *Practice mocks:* `MockNVDAB`, `USDCMock`, `cUSDCMock`, vault-held practice Desk inventory, Yahoo-synced `StockPriceOracle` price board (30-day window + automated workflow), and user-selectable copy-trade `%` drift scenarios.
- **AI assistance disclosure:** AI coding assistance was used for boilerplate, test scaffolding, documentation drafts, and browser checks alongside human direction, live on-chain execution, and independent verification of every contract and receipt.
- **Documents to inspect:** [`THREAT-MODEL.md`](THREAT-MODEL.md) · [`visibility.json`](visibility.json) · [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json) · [`data/pool-concentration.json`](data/pool-concentration.json)

```bash
# Run all 24 Foundry contract + privacy + fuzz + HCU tests
cd contracts && forge test -vv --no-dynamic-test-linking

# Run frontend unit tests (13 tests)
npm test

# Rebuild the repeatable multi-chain pool concentration dataset
npm run census:pools

# Typecheck and build the frontend + browser encryption worker
npm run typecheck && npm run build
```
