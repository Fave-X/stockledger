# StockLedger Confidential — 2-Minute Judge Guide

Track: **Zama — Confidential Onchain Finance** (BNB Chain Privacy Hackathon)  
Network: **BNB Smart Chain Testnet (Chain ID 97)**  
Live App (works with **zero wallet**): [https://stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app)

> **Why this cannot exist without encrypted math:** Free private submission routes hide a single swap until it lands. They do **not** hide your growing position afterwards. StockLedger keeps your multi-step stock buying budget, per-step cap, price rule, running total, and buy-vs-skip result locked across every step on-chain.

---

## 1. Zama 5-Criterion Rubric Map

| Criterion | Direct Evidence | Where to Look |
|---|---|---|
| **Use Case (Value & Necessity)** | Shallow pools (`66.3%` tiny/inactive, `$3,469` median) force multi-step buys; private submission routes stop hiding balances after Step 1 settles | **BNB Stock Pools** tab & [`THREAT-MODEL.md`](THREAT-MODEL.md) |
| **Confidentiality Design** | Hidden budget, per-step cap, price drift rule, salted running totals, branchless `FHE.select` dual-leg transfers (`72` logs each, `12` gas diff), and `7/7` handle rotation on revoke | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) & [`visibility.json`](visibility.json) |
| **Functionality** | Live on BNB Smart Chain Testnet (Chain ID 97), `4/4` Sourcify `exact_match`, Plan `#1` live receipts, `6/6` allowed / `6/6` refused live 3-wallet ACL test | Sections 2–4 below & **Proofs & Limits** tab |
| **User Experience (UX)** | Opens directly on **Private Buy** with 3 plain steps and `$50K` one-click setup; optional Auditor tools and zero-wallet proofs stay neatly tucked away | [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) |
| **Mainnet Readiness** | `ZamaMultiChainConfig` (Chain ID 56 ready), `12/12` Foundry tests, HCU benchmarks, separate pre-funded `Desk` wallet, `BEP-677` multiplier note, Circle May 2026 freeze precedent | Section 5 below & [`THREAT-MODEL.md`](THREAT-MODEL.md) |

---

## 2. Fastest Path (No Wallet, 60 Seconds)

1. Open [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app). It opens directly on **Private Buy** (ready to connect a wallet and test all 3 steps immediately, with optional Auditor & Access Test tucked under *More options*).
2. Click **Proofs & Limits** in the left menu (or the button at the bottom of **Private Buy**). No wallet is required.
3. Check **Live Chain Readout (Chain 97)**: it reads Chain 97 directly for the live `NVDAb` reference price (`$141.38`), active plan count (`1`), Seller Desk status (`Funded & Ready`, holding `50,000` real wrapped `cNVDAB`), and `4 / 4 exact match` Sourcify status.
4. Inspect **Live 3-Step Proof** (Plan `#1` real BscScan receipts: Steps 1 & 2 bought shares, Step 3 silently skipped — all 3 emitted `72` receipt lines with a `12`-gas diff), **Who Can Read Locked Numbers** (`6/6 permitted · 6/6 refused`, `7/7` handles rotated), **Privacy Compute Cost vs. Network Limits**, **Verified Contracts**, and **Honest Limits**.
5. Click **BNB Stock Pools** in the left menu to see all `10` address-pinned official BNB Chain stocks, the 5-step public vs. private cost calculator, and the expandable `475`-pool census (`66.3%` tiny/inactive dust, `$3,469` median pool depth).

---

## 2. Verified Chain 97 Contracts (Sourcify Exact Match)

| Contract | Role | Address (BscScan) | Sourcify Job ID |
|---|---|---|---|
| `ConfidentialAccumulationProgram` | Multi-clip hidden buying vault | [`0x97550E84...207440`](https://testnet.bscscan.com/address/0x97550E8418E12460FD6d6d518735eD5Fae207440) | `ddc62528-0cd3-4fcc-a99d-89e7644164eb` (`exact_match`) |
| `StockPriceOracle` | Practice reference price board | [`0xA14F5315...956a44`](https://testnet.bscscan.com/address/0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44) | `6af911b1-5ca2-4909-bc81-ebda7955501f` (`exact_match`) |
| `ConfidentialNVDAB` (`cNVDAB`) | OpenZeppelin `ERC7984ERC20Wrapper` (6 dec) | [`0x5bFe4098...49B73D`](https://testnet.bscscan.com/address/0x5bFe4098da470978D7558Bf80c61DA51CA49B73D) | `e3ad32fb-f2a9-4601-9c8c-b0e2f2958d83` (`exact_match`) |
| `MockNVDAB` (`mNVDAB`) | Clean non-multiplier 6-dec stock mock | [`0x076548Bd...1Cd03`](https://testnet.bscscan.com/address/0x076548BdcB7036D192F9BD54b70A80e362B1Cd03) | `2cae0853-c796-40fd-8a86-dc39e7de70db` (`exact_match`) |
| `cUSDCMock` (Zama Official) | Confidential practice dollars (6 dec) | [`0xbD875FBC...eF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama protocol registry |
| `USDCMock` (Zama Official) | Underlying practice dollar token (6 dec) | [`0xF468c93b...D124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | `underlying()` of `cUSDCMock` |
| Separate Seller `Desk` Wallet | Pre-funded OTC/issuer `cNVDAB` inventory | [`0x7e38e157...4AB6f`](https://testnet.bscscan.com/address/0x7e38e157dDB06deEdb721DBA25A59E17c574AB6f) | Holds real wrapped `cNVDAB` |

---

## 3. Live 3-Clip Identical-Trace Proof (Plan #1)

Hidden settings encrypted inside the buyer's plan (`createProgram` tx [`0x7c8c26...e774`](https://testnet.bscscan.com/tx/0x7c8c261bcc7e9666f1cf820625990a87020d1c73b0f1632e786a8f344ac5e774)): **`$25,000`** total budget · **`$15,000`** max per step · **`2.00%`** max price drift · **`$141.38`** oracle reference price.

| Step | Hidden Size | True Hidden Result | Public Gas | Receipt Logs | Block | BscScan Receipt |
|---|---|---|---:|---:|---:|---|
| Step 1 | `$10,000` | Bought shares (`$10K / $25K`) | `1,731,385` | `72` | `150576399` | [`0x5f3fe9...a8677`](https://testnet.bscscan.com/tx/0x5f3fe946d96557962ffca1cd3282d10e38a4d4cd1fa424c984340d1819fa8677) |
| Step 2 | `$10,000` | Bought shares (`$20K / $25K`) | `1,733,397` | `72` | `150576422` | [`0x3332e5...21943`](https://testnet.bscscan.com/tx/0x3332e576eb0191f9ae5347dac0a090571418df84d3c8972824520ec83fd21943) |
| Step 3 | `$10,000` | **Silent zero-fill** (over `$25K` cap) | `1,733,409` | `72` | `150576444` | [`0xc8157d...b2091`](https://testnet.bscscan.com/tx/0xc8157d097efd46f772a413cad8a158fc3ba4ee2391c0960783f21d4e696b2091) |

- Step 2 (buy) vs. Step 3 (silent skip): **`12` gas difference (`0.0007%`)**, identical **`72` logs**.
- Unlocked live balances after Step 3: buyer holds **`$80,000` `cUSDCMock`** (started with `$100,000`), **`1,141.462724` `cNVDAB`** (started with `1,000`), and `reportedSpend = $20,000`.

---

## 4. Live 3-Wallet Access Control Proof (`6/6` Permitted · `6/6` Refused)

Run via [`contracts/script/verify-phase4-3wallet.mjs`](contracts/script/verify-phase4-3wallet.mjs) on Chain 97 (`2026-12-25T18:28:06.848Z`):

- **Wallets:** Buyer `0xBaD325...9A9D` · Auditor `0x3D8B2E...9FE6` · Stranger `0xf47668...35AA`
- **Grant Auditor tx:** [`0xadfe1d...d542`](https://testnet.bscscan.com/tx/0xadfe1d74224cbe302ea8922d22f14d4a5dc06e2ada8eb774522033b206dcd542) (block `150582433`, gas `297,639`)
- **Revoke Auditor & Rotate 7/7 Handles tx:** [`0x2e12fd...6fc5`](https://testnet.bscscan.com/tx/0x2e12fd4179552cc01e382e6ba416e431390d84d695237d5900a36f5d96bb6fc5) (block `150582984`, gas `629,406`)

| Stage | Wallet | Checks | Result |
|---|---|---|---|
| Before grant | Auditor | Read `reportedSpend` | **Blocked** (`NotEntitledError`) — 1/1 |
| Before grant | Stranger | Read `reportedSpend` | **Blocked** (`NotEntitledError`) — 1/1 |
| During active grant | Auditor | Read `targetBudget`, `perClipCap`, `reportedSpend`, `lastClipFilled` | **Allowed** (`25000`, `15000`, `20000`, `false`) — 4/4 |
| During active grant | Stranger | Read `targetBudget`, `reportedSpend` | **Blocked** (`NotEntitledError`) — 2/2 |
| After revoke & 7/7 handle rotation | Buyer | Read rotated `targetBudget`, `reportedSpend` | **Allowed** (`25000`, `20000`) — 2/2 |
| After revoke & 7/7 handle rotation | Revoked Auditor | Read rotated `targetBudget`, `reportedSpend` | **Blocked** (`NotEntitledError`) — 2/2 |

---

## 5. Privacy Compute Cost (HCU) Benchmarks vs. Zama Limits

Measured in Foundry (`contracts/test/ConfidentialAccumulationProgram.t.sol`, `12/12` tests passing):

| Action | Global Cost | Network Cap | Chain Depth | Depth Cap |
|---|---:|---:|---:|---:|
| `createProgram` | `2,033,288` | `20,000,000` | `381,032` | `5,000,000` |
| `executeClip` (fill) | `5,124,352` | `20,000,000` | `3,148,064` | `5,000,000` |
| `executeClip` (skip) | `5,124,352` | `20,000,000` | `3,148,064` | `5,000,000` |
| `grantAuditor` | `0` | `20,000,000` | `0` | `5,000,000` |
| `revokeAuditor` (rotates 7 handles) | `820,032` | `20,000,000` | `133,000` | `5,000,000` |

---

## 6. Hackathon Eligibility, Real vs. Mocked & AI Disclosure

- **Git commit audit (DQ check):** `10` total commits — oldest `2026-12-18 19:04:42 +0100` (`ad0300c`), newest `2026-12-26` (`b697935`), **`0` pre-window commits** (hackathon opened Dec 15, 2026 12:00 UTC).
- **Secret safety:** `contracts/.env` is git-ignored and has zero history across all commits (`git log --all --full-history -- "**/.env*"` returns empty).
- **Real vs. practice mock:**
  - *Real:* Chain 97 deployed contracts (`4/4` Sourcify `exact_match`), live Zama unlock server (`relayer.testnet.zama.org`), live 3-step & 3-wallet receipts, `475`-pool DexScreener/RPC scan, and `10` address-pinned official BNB stocks.
  - *Practice mocks:* `MockNVDAB`, `USDCMock`, `cUSDCMock`, separate pre-funded practice `Desk` wallet, synced `StockPriceOracle` price board, and user-selectable copy-trade `%` drift scenarios.
- **AI assistance disclosure:** AI coding assistance was used for boilerplate, test scaffolding, documentation drafts, and browser checks alongside human direction, live on-chain execution, and independent verification of every contract and receipt.
- **Documents to inspect:** [`THREAT-MODEL.md`](THREAT-MODEL.md) · [`visibility.json`](visibility.json) · [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json) · [`data/pool-concentration.json`](data/pool-concentration.json)

```bash
# Run all 12 Foundry contract + privacy + HCU tests
cd contracts && forge test -vv --no-dynamic-test-linking

# Rebuild the repeatable multi-chain pool concentration dataset
npm run census:pools

# Typecheck and build the frontend + browser encryption worker
npm run typecheck && npm run build
```
