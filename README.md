<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset=".github/assets/banner-light.svg" />
      <img alt="StockLedger Confidential — Private multi-step buying for tokenised stocks on BNB Chain" src=".github/assets/banner-light.svg" width="100%" />
    </picture>
  </a>
</p>

<h1 align="center">StockLedger Confidential</h1>

<p align="center">
  <strong>Private multi-step buying for tokenised stocks on BNB Chain — backed by real pool-depth measurements.</strong>
</p>

<p align="center">
  <strong>
    <a href="https://stockledger-tracker.vercel.app">Open the app</a> ·
    <a href="JUDGES.md">2-Minute Judge Guide</a> ·
    <a href="https://stockledger-tracker.vercel.app/llms-full.txt">AI Docs (llms-full.txt)</a> ·
    <a href="THREAT-MODEL.md">Threat Model</a> ·
    <a href="visibility.json">Visibility Map</a> ·
    <a href="https://github.com/Fave-X/stockledger">GitHub</a>
  </strong>
</p>

Split tokenised stock purchases across shallow pools without exposing your budget, step limit, price rule, running spend, or buy-vs-skip outcome on-chain. **StockLedger Confidential** pairs real BNB Chain pool-depth research (**BNB Stock Pools**) directly with an encrypted multi-step buying desk (**Private Buy**) powered by Zama FHEVM on BNB Smart Chain Testnet (Chain ID 97), plus a zero-wallet **Zero-Leak Blind Verification Card** under **Proofs & Limits**.

Built for the **BNB Chain Privacy Hackathon · Zama: Confidential Onchain Finance** — see [How StockLedger meets the hackathon](#how-stockledger-meets-the-hackathon).

## At a glance

| | |
|---|---|
| **What it is** | Encrypted multi-step tokenised stock buying desk + real BNB Chain pool-depth research terminal |
| **Who it's for** | Funds, DAOs, treasuries, and analysts buying tokenised stocks in shallow pools |
| **Integrations** | Zama FHEVM (`@fhevm/solidity@0.14.9`, `@zama-fhe/sdk@3.10.0`), OpenZeppelin `ERC7984ERC20Wrapper`, DexScreener, BNB/Solana/EVM public RPCs, Yahoo Finance reference quotes |
| **Real vs. practice** | Real: 4 Sourcify `exact_match` Chain 97 contracts, live browser encryption, Zama testnet unlock server, 475-pool census · Practice mocks: `MockNVDAB`, `USDCMock`, `cUSDCMock`, Desk inventory, synced oracle updater |
| **How you act** | Connect wallet → lock `$50,000` play dollars → encrypt budget, step cap, and price rule → execute private steps → unlock balances locally or grant/revoke timed read-only auditor passes |
| **Safety** | On-chain oracle divisor only (never caller calldata), `euint128` overflow guard, `spendSalt` collision defense, atomic vault-held Desk inventory, `7/7` handle rotation on auditor revoke |
| **Proof** | **`0` gas diff** (`1,743,267` each) and **`74` logs** on Plan `#1` Step 2 vs. Step 3 · Plan `#2` `+3.00%` price-guard skip (`74` logs) · `6/6` allowed, `6/6` refused (`NotEntitledError`) · `4/4` Sourcify `exact_match` · [`forge test` `24/24`](#proof) · [`npm test` `13/13`](#proof) |
| **Size** | `21,087` lines across `62` tracked source/test files (`1,683` Solidity, `1,135` tests) · first commit `2026-12-18` |
| **Try it** | [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) — **Private Buy** is ready on load; zero-wallet live RPC verifier lives in **Proofs & Limits** |

**Reviewing with an AI assistant?** Give it this README and [`llms-full.txt`](https://stockledger-tracker.vercel.app/llms-full.txt) ([`llms.txt`](https://stockledger-tracker.vercel.app/llms.txt) is the index). Every claim below links directly to the code that enforces it; [Everything StockLedger does](#everything-stockledger-does) and [Under the hood](#under-the-hood) are the full collapsible reference, [Proof](#proof) lists every Chain 97 transaction, and the [Code map](#code-map) shows where each file lives.

<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <img alt="StockLedger Confidential — Private Buy live screen" src=".github/assets/screen-private-buy.png" width="100%" />
  </a>
</p>

## The problem

Tokenised stocks often look deep by total minted supply, yet most liquidity pools holding them are small:

1. In our repeatable scan of `872` token deployments across BNB Chain, Solana, and Ethereum, we found `475` unique trading pools — `66.3%` hold under `$10K` or sit inactive, and the median pool holds only **`$3,469`** (compared to a `$90,987` average skewed by a few larger pools).
2. A buyer cannot clear a `$100K–$2M` stock order in one trade without moving the price sharply. They must split purchases across multiple steps over hours or days.
3. Free private submission routes on BNB Chain hide a single transaction **only until it lands**. As soon as Step 1 settles in public storage, watchers can see the buyer's growing token balance and bid up prices ahead of Steps 2 through 10.

## The idea

> **Private submission routes and 300ms sealed-batch auctions hide an order only until it lands. They do not hide your growing position afterwards. Encrypted math computes on persistent hidden state.**

| Approach | During Order | After Step 1 Settles |
|---|---|---|
| **Public BNB Pool** | Size & wallet visible | Balance climbs publicly; copycats front-run Steps 2–10 |
| **Private Route / 300ms Sealed Batch** | Order hidden briefly until mined | Balance still turns public right after Step 1 settles |
| **StockLedger Private Buy (Zama FHE)** | Size & rules locked in browser | Budget, step cap, price rule, spend & buy-vs-skip stay hidden **across every step** |

StockLedger connects two halves:

1. **BNB Stock Pools (why you must split):** Measures real BNB Chain `bStocks` and Ondo BSC pool depth (pinned strictly by exact contract address to block fake copycat tokens), exposes pool concentration, and simulates 5-step public vs. private buying costs.
2. **Private Buy (how you execute privately):** Lets a buyer lock a hidden total budget, per-step cap, and price-drift rule in the browser using `@zama-fhe/sdk`. Each buying step settles atomically against vault-held Desk inventory of wrapped `cNVDAB`, emitting the exact same public gas and receipt-line count whether the step buys shares or quietly skips at `$0`.

### Why real users stay blind (Public Chain View vs. Disclosed Benchmark)

Real users **never publish decrypted receipts**. On BscScan, watchers see only scrambled 32-byte ciphertext handles, identical gas, and identical log counts. In **Proofs & Limits**, our **Zero-Leak Blind Verification Card** defaults to **Public Chain View (Blind)** — and includes an opt-in **Reveal Owner's Test Key (Benchmark Plan #1)** toggle solely so judges can verify that our own test wallet's buys and silent `$0` skips look identical on-chain.

| Plan #1 Step | Public Chain View (What Bots See) | Test Key Disclosed (Judges Only) | Public Gas | Receipt Lines |
|---|---|---|---:|---:|
| Step 1 (`seq=1`) | **HIDDEN** (encrypted handle) | Bought `$10,000` (`$10K / $25K`) | `1,741,255` | `74` |
| Step 2 (`seq=2`) | **HIDDEN** (encrypted handle) | Bought `$10,000` (`$20K / $25K`) | **`1,743,267`** | **`74`** |
| Step 3 (`seq=3`) | **HIDDEN** (encrypted handle) | **Silent zero-fill** (over `$25K` cap) | **`1,743,267`** | **`74`** |
| Plan #2 Step 1 | **HIDDEN** (encrypted handle) | `+3.00%` jump (`>2.00%` cap) → `$0` | `1,741,807` | **`74`** |

## Demo video

<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <img alt="StockLedger Confidential — Zero-leak blind verification card and Chain 97 proofs" src="public/og-card.png" width="100%" />
  </a>
</p>

Follow the 5-step zero-wallet proof directly on [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) *(video recording target: Jan 13, 2027)*:

1. Open **Proofs & Limits** in the left menu (no wallet needed).
2. Read the **Zero-Leak Blind Verification Card** in its default **Public Chain View (Blind)** — amounts and outcomes stay hidden.
3. Click **Verify Live on Chain 97** — your browser queries BNB Testnet directly (`eth_getTransactionReceipt`) and verifies **`0` gas diff**, **`74` logs each**, and the live block number.
4. Click **Inspect Live Handles** on Plan `#1` to read all `7` raw scrambled 32-byte handles directly from Chain 97.
5. Switch to **Reveal Owner's Test Key (Benchmark Plan #1)** to confirm Step 2 bought `$10,000` while Step 3 quietly skipped at `$0` with zero gas difference.

## How it works

```mermaid
flowchart LR
  subgraph Market["Public Market Data (Half 1)"]
    DEX["DexScreener + Address Pinning"]
    RPC["BNB / Solana / EVM Public RPCs"]
    CEN["build-pool-concentration.mjs\n475 unique pools"]
  end

  subgraph Desk["Encrypted Buying Desk (Half 2 · Chain 97)"]
    WEB["Browser (@zama-fhe/sdk/web)\nWeb Worker encryption"]
    REL["Zama Unlock Server\nrelayer.testnet.zama.org"]
    ORC["StockPriceOracle\n(public reference price)"]
    VLT["ConfidentialAccumulationProgram\nsalted math + identical logs"]
    DSK["Vault-Held Desk Inventory\n50,000 wrapped cNVDAB"]
  end

  DEX --> CEN --> WEB
  RPC --> CEN
  WEB -->|"locked rules & steps"| VLT
  ORC -->|"plaintext price divisor"| VLT
  DSK -->|"atomic cNVDAB leg"| VLT
  VLT <-->|"EIP-712 signed unlocks"| REL
```

Edit the Mermaid sources: [`.github/diagrams/architecture.mmd`](.github/diagrams/architecture.mmd) · [`.github/diagrams/flow.mmd`](.github/diagrams/flow.mmd) · [Render recipe](.github/diagrams/README.md)

### Built on Zama & BNB Chain

| Piece | What it does | Where in the code |
|---|---|---|
| **`@fhevm/solidity@0.14.9` (`ZamaMultiChainConfig`)** | Encrypted types (`euint64`, `euint128`, `ebool`), branchless `FHE.select`, random `spendSalt`, zero-rewrite move from Chain 97 to Chain 56 | [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) |
| **`@zama-fhe/sdk@^3.10.0` (`bscTestnet` + `web()`)** | Browser Web Worker encryption, EIP-712 permits, and live decryption against `https://relayer.testnet.zama.org` | [`src/lib/confidentialDesk.ts`](src/lib/confidentialDesk.ts) |
| **OpenZeppelin `ERC7984ERC20Wrapper`** | Standard 6-decimal confidential stock wrapper (`cNVDAB`) paired with Zama's official `cUSDCMock` | [`contracts/src/ConfidentialNVDAB.sol`](contracts/src/ConfidentialNVDAB.sol) |
| **`StockPriceOracle` (Chain 97)** | On-chain reference price board read exclusively via public plaintext divisors (never caller calldata) | [`contracts/src/StockPriceOracle.sol`](contracts/src/StockPriceOracle.sol) |
| **DexScreener + Public RPCs + Yahoo Quotes** | Exact-address pool matching, `>3×`/`<0.33×` outlier filtering, on-chain supply, and TradFi reference spread (`bps`) | [`server/adapters/dexScreener.ts`](server/adapters/dexScreener.ts), [`server/adapters/evmRpc.ts`](server/adapters/evmRpc.ts), [`server/adapters/tradfiQuotes.ts`](server/adapters/tradfiQuotes.ts) |

## Everything StockLedger does

<details>
<summary><b>Private Buy &amp; Proofs &amp; Limits</b>: Clean 3-step buying desk on load, zero-wallet blind verifier &amp; ciphertext inspector in Info</summary>

Implemented in [`src/components/ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx), [`src/components/ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx), [`src/components/MethodologyView.tsx`](src/components/MethodologyView.tsx), and [`src/lib/confidentialDesk.ts`](src/lib/confidentialDesk.ts).

| Surface | What it does | Code |
|---|---|---|
| **Private Buy (default landing)** | Steps 1–3 with upfront budget bounds validation (`validatePlanInputs`), `$50K` play money setup, lock secret rules, buy a slice privately, unlock balances locally, and disconnect/account-sync | [`ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx) |
| **More options (collapsible)** | Tucks **Temporary Auditor Pass** (timed share + revoke/rotate all `7` codes) and **Try Peeking at Demo Plan #1** out of the main flow | [`ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx) |
| **Zero-Leak Blind Verification Card** | Defaults to **Public Chain View (Blind)** showing `HIDDEN` amounts/outcomes; opt-in **Reveal Owner's Test Key (Benchmark Plan #1)**; **Verify Live on Chain 97** RPC button; **Live Ciphertext Inspector** (`7` raw 32-byte handles); **Download Blind Card (PNG)**; **Copy Judge Summary** | [`ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx) |
| **Proofs &amp; Limits (zero wallet)** | Live Chain 97 readout, Plan `#1` & `#2` receipt tables, 3-wallet ACL scorecard, HCU cost table, Sourcify exact match table, honest limits, and expandable live feed health | [`MethodologyView.tsx`](src/components/MethodologyView.tsx) |

</details>

<details>
<summary><b>BNB Stock Pools</b>: Address-pinned BNB stocks, 5-step public vs. private cost calculator, and expandable 475-pool census</summary>

Implemented in [`src/components/BnbMarketLeakLabView.tsx`](src/components/BnbMarketLeakLabView.tsx), [`scripts/build-pool-concentration.mjs`](scripts/build-pool-concentration.mjs), and [`data/pool-concentration.json`](data/pool-concentration.json).

| Surface | What it does |
|---|---|
| **Official BNB Chain Stocks** | Lists `5` official `bStocks` (`NVDAB`, `TSLAB`, `GOOGLB`, `AAPLB`, `SPCXB`) and `5` official Ondo BSC tokens (`NVDAon`, `TSLAon`, `AAPLon`, `GOOGLon`, `MSFTon`), pinned by exact contract address |
| **5-Step Cost Calculator** | Compares `1 Big Public Buy`, `5 Public Steps` (where copycats react after Step 1), and keeping steps hidden on **Private Buy** |
| **More details (collapsible)** | Tucks the `475`-pool size breakdown (`872` deployments, `66.3%` tiny/inactive dust, `$3,469` median depth) and chain comparison table |

</details>

<details>
<summary><b>Explore Stocks</b>: All Stocks, Trade Calculator, Compare Stocks, and Issuers &amp; Chains</summary>

Implemented in [`src/App.tsx`](src/App.tsx), [`src/components/ExecutionLabView.tsx`](src/components/ExecutionLabView.tsx), [`src/components/DistributionPanel.tsx`](src/components/DistributionPanel.tsx), [`src/components/LedgerTable.tsx`](src/components/LedgerTable.tsx), and [`src/components/TokenDossierDrawer.tsx`](src/components/TokenDossierDrawer.tsx).

| View | Purpose |
|---|---|
| **All Stocks** | Search and browse every tokenised stock across 6 chains with live tape, supply vs. volume chart, CSV export, and Markdown brief copy |
| **Trade Calculator** | Cross-venue `$5K–$1M` price-impact simulator and fragmentation score |
| **Compare Stocks** | Side-by-side comparison of every version of the same stock across chains and issuers |
| **Issuers &amp; Chains** | Combined view with an inline `By Issuer` / `By Blockchain` toggle comparing supply against real trading |

</details>

## Under the hood

<details>
<summary><b>Branchless encrypted math &amp; overflow safety</b>: Identical gas, identical logs, zero spoofed prices</summary>

Enforced in [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) and verified in [`contracts/test/ConfidentialAccumulationProgram.t.sol`](contracts/test/ConfidentialAccumulationProgram.t.sol):
- Reads reference prices solely from `StockPriceOracle` using public plaintext divisors (`FHE.div(euint128, uint128)`).
- Widens intermediate multiplication to `euint128` and caps budgets at `MAX_SAFE_BUDGET` (`$100M`).
- Pre-warms buyer token slots in `createProgram` (`_warmTokenSlots`) and adds a non-zero random 32-bit `spendSalt` to internal accumulators to prevent raw-zero handle collisions.
- Executes both `cUSDCMock` and `cNVDAB` transfers unconditionally, checking vault-held Desk stock balance (`shares <= vaultStockBal`) inside encrypted math *before* moving buyer dollars so buyers can never pay for zero shares.

</details>

<details>
<summary><b>Live 3-wallet permission &amp; rotation proof</b>: 6/6 allowed, 6/6 refused, 7/7 handles rotated</summary>

Executed by [`contracts/script/verify-phase4-3wallet.mjs`](contracts/script/verify-phase4-3wallet.mjs) and stored in [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json):
- Pre-grant: Auditor and Stranger both blocked (`NotEntitledError`).
- Active grant ([`0xe3da31...1e4ce`](https://testnet.bscscan.com/tx/0xe3da31234d8342422a52dfc96d65ec750f2d65ed7faa0916b8f6ecdbcfc1e4ce)): Auditor reads `4/4` plan values; Stranger blocked `2/2`.
- Revoke & rotate ([`0xea4ec1...9f2c4`](https://testnet.bscscan.com/tx/0xea4ec18f76be2c741dccc1ff92ffe4d935d52ecb6783352b174981bd8069f2c4)): all `7` user-facing handles change; Buyer reads `2/2` rotated values; revoked Auditor blocked `2/2`.

</details>

<details>
<summary><b>API &amp; backend aggregation</b>: Express locally, Vercel Functions in production</summary>

Shared aggregator in [`server/services/aggregator.ts`](server/services/aggregator.ts) backs both [`server/index.ts`](server/index.ts) and [`api/`](api/) (`/api/overview`, `/api/health`, `/api/stocks`, `/api/stocks/:id`, `POST`-only `/api/refresh`) with a 5-minute cache and graceful fallback snapshot.

</details>

<details>
<summary><b>Privacy compute cost (HCU) vs. Zama limits</b>: Every operation well under network caps</summary>

Measured in Foundry (`contracts/test/ConfidentialAccumulationProgram.t.sol`):

| Action | Global Cost | Network Cap | Chain Depth | Depth Cap |
|---|---:|---:|---:|---:|
| `createProgram` | `2,033,288` | `20,000,000` | `381,032` | `5,000,000` |
| `executeClip` (fill) | `5,298,352` | `20,000,000` | `3,173,064` | `5,000,000` |
| `executeClip` (skip) | `5,298,352` | `20,000,000` | `3,173,064` | `5,000,000` |
| `grantAuditor` | `0` | `20,000,000` | `0` | `5,000,000` |
| `revokeAuditor` (rotates 7 handles) | `820,032` | `20,000,000` | `133,000` | `5,000,000` |

</details>

## How StockLedger meets the hackathon

Built for the **BNB Chain Privacy Hackathon — Zama: Confidential Onchain Finance** track (`$10,000 cUSDT` pool).

### Official Zama 5-Criterion Rubric Mapping

| Zama Rubric Criterion | How StockLedger Answers It | Proof |
|---|---|---|
| **Use Case (Value & Necessity)** | Private submission routes hide one swap only until it lands; shallow pools (`66.3%` tiny/inactive, `$3,469` median) force multi-step buys that expose growing positions unless state stays encrypted across steps | [`THREAT-MODEL.md`](THREAT-MODEL.md), [`BnbMarketLeakLabView.tsx`](src/components/BnbMarketLeakLabView.tsx) |
| **Confidentiality Design** | Encrypts `targetBudget`, `perClipCap`, `maxDeviationBps`, salted running totals, and `lastClip*` outcomes; enforces atomic Desk inventory + `FHE.select` dual-leg zero transfers (**`0` gas diff**, `74` logs each); **Blind Verification Card** defaults to `HIDDEN` public chain view; rotates `7/7` handles on revoke | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol), [`ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx), [`visibility.json`](visibility.json) |
| **Functionality** | Deployed end-to-end on BSC Testnet (Chain ID 97) with `@fhevm/solidity@0.14.9`, `@zama-fhe/sdk@3.10.0`, `4/4` Sourcify `exact_match`, live Plan `#1` & `#2` receipts, `6/6` ACL proof, and live browser RPC verifier | [`JUDGES.md`](JUDGES.md), [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json) |
| **User Experience (UX)** | Opens directly on **Private Buy** with focused 3-tab menu (`Market Explorer` collapsible), honest 4-prompt setup copy, inline encryption progress, stock-handoff notice, and zero-wallet **Blind Verification Card** + **Live Ciphertext Inspector** | [`ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx), [`ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx) |
| **Mainnet Readiness** | Inherits `ZamaMultiChainConfig` (Chain ID 56 ready), `24/24` Foundry tests (incl. 2 fuzz suites), `13/13` frontend tests, HCU benchmarks, atomic vault-held Desk inventory, GitHub Actions CI, 30-day Yahoo Finance oracle sync, `BEP-677` multiplier note, and Circle May 2026 freeze disclosure | [`THREAT-MODEL.md`](THREAT-MODEL.md), [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

### Zama Track Requirements Mapping

| Track Requirement | Where It Lives |
|---|---|
| **Confidential Onchain Finance on BNB Smart Chain Testnet** | Deployed Vault V2 ([`0xdc3266b4...93179`](https://testnet.bscscan.com/address/0xdc3266b43A87381189142C2436494C0826d93179)), Oracle, and `cNVDAB` wrapper on Chain ID 97 |
| **ERC-7984 encrypted balances & transfer amounts** | [`ConfidentialNVDAB.sol`](contracts/src/ConfidentialNVDAB.sol) (OpenZeppelin `ERC7984ERC20Wrapper`) + official Zama `cUSDCMock` |
| **Computations directly on encrypted data** | Branchless budget cap, per-step cap, price-drift check, and atomic inventory check inside [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) |
| **Compliance / selective disclosure** | Public sender/ticker metadata + contract-enforced expiring `grantAuditor` + `revokeAuditor` handle rotation (`7/7` rotated) |
| **Confidentiality central to use case** | Without persistent encrypted state, multi-step buying in `$3,469` median pools exposes growing positions immediately after Step 1 |

### Eligibility & Disclosure

- **Build window:** First commit `2026-12-18 19:04:42 +0100` (`ad0300c`) — strictly after the Dec 15, 2026 12:00 UTC opening (`0` pre-window commits; `0` `.env` files in git history).
- **AI assistance disclosure:** Built solo with AI coding assistance for scaffolding, tests, documentation drafts, and browser checks, alongside human product design, live Chain 97 execution, and independent verification of every contract, receipt, and number.

## Proof

### On-Chain BNB Smart Chain Testnet (Chain ID 97) Ledger

Accounts: [Vault V2 (`0xdc3266b4...93179`)](https://testnet.bscscan.com/address/0xdc3266b43A87381189142C2436494C0826d93179) · [Buyer/Deployer (`0xBaD325...9A9D`)](https://testnet.bscscan.com/address/0xBaD325Ab629314358Ee25A82578B5DA63c099A9D) · [Seller Desk (`0x7e38e1...4AB6f`)](https://testnet.bscscan.com/address/0x7e38e157dDB06deEdb721DBA25A59E17c574AB6f)

| Block | Action | Gas | Logs | BscScan Receipt |
|---:|---|---:|---:|---|
| `151347751` | Plan `#1` Step 1 (publicly blind; test key: bought `$10K`) | `1,741,255` | `74` | [`0xfe1305...8000f`](https://testnet.bscscan.com/tx/0xfe130550fcfef098313420628b295b46f468a601337af80645f2a233f378000f) |
| `151347777` | Plan `#1` Step 2 (publicly blind; test key: bought `$10K`) | **`1,743,267`** | **`74`** | [`0x0ea034...f7a4b`](https://testnet.bscscan.com/tx/0x0ea034c33a42d36236e582050275093cd48023d75fa7eabb146396ab9d1f7a4b) |
| `151347800` | Plan `#1` Step 3 (publicly blind; test key: quiet `$0` skip) | **`1,743,267`** | **`74`** | [`0x08ce81...f3ae4`](https://testnet.bscscan.com/tx/0x08ce8152783e7d292609b04bcbca6319df5bcb1d4117b4276c41e84a95df3ae4) |
| `151347848` | Plan `#2` Step 1 (`+3.00%` oracle jump `>` hidden `2.00%` cap → `$0`) | `1,741,807` | **`74`** | [`0x2462c0...ab9b8`](https://testnet.bscscan.com/tx/0x2462c0cbea5344d4dd145464de0e2e98ef8dbb6d99d34a7c11699846e82ab9b8) |
| `151348241` | `grantAuditor` (timed pass; Auditor unlocked `4/4`) | `297,716` | — | [`0xe3da31...1e4ce`](https://testnet.bscscan.com/tx/0xe3da31234d8342422a52dfc96d65ec750f2d65ed7faa0916b8f6ecdbcfc1e4ce) |
| `151348277` | `revokeAuditor` (rotates `7/7` handles; revoked & stranger `6/6` blocked) | `629,582` | — | [`0xea4ec1...9f2c4`](https://testnet.bscscan.com/tx/0xea4ec18f76be2c741dccc1ff92ffe4d935d52ecb6783352b174981bd8069f2c4) |

### Automated Tests & CI

- **GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):** runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and `forge test -vv --no-dynamic-test-linking`.
- **Smart contracts:** `24/24` passed (`3` in `ConfidentialNVDAB.t.sol`, `21` in `ConfidentialAccumulationProgram.t.sol` including `2` fuzz suites).
- **Frontend & registry invariants:** `13/13` passed (`tests/marketAndDesk.test.ts`).

## Code map

```text
stockledger/
├── .github/
│   ├── assets/           # Light/dark SVG banners + live UI screenshots
│   ├── diagrams/         # Mermaid sources (architecture.mmd, flow.mmd) + brand themes
│   ├── submission/       # Ready-to-paste HackQuest fields.md & story.md
│   └── workflows/        # ci.yml (web + Foundry tests) & sync-oracle.yml (Chain 97 oracle sync)
├── api/                  # Vercel serverless handlers (/api/overview, /api/health, /api/stocks, POST /api/refresh)
├── contracts/            # Foundry workspace (Zama FHEVM 0.14.9), tests, live proof scripts & deployments
│   ├── deployments/      # Verified Chain 97 addresses, Sourcify IDs, 3-step & 3-wallet proofs
│   ├── script/           # Deploy, oracle sync & live verification scripts (Phase 1, 2, 4)
│   ├── src/              # MockNVDAB, ConfidentialNVDAB, StockPriceOracle, ConfidentialAccumulationProgram
│   └── test/             # 24 Foundry tests (incl. 2 fuzz suites, identical-trace gas/logs & HCU profiling)
├── data/                 # Repeatable pool-concentration.json dataset
├── public/               # favicon.svg, og-card.png (1200x630), llms.txt & llms-full.txt
├── scripts/              # Repeatable multi-chain pool census script (build-pool-concentration.mjs)
├── server/               # Express dev server, RPC/DexScreener/Yahoo adapters & aggregator
├── shared/               # Shared types & address-pinned multi-chain stock registry
├── src/                  # React 19 UI (ConfidentialDeskView, ProofReceiptCard, BnbMarketLeakLabView, charts, table)
├── tests/                # 13 frontend unit tests (simulator math, outlier filter, plan bounds, evidence invariants)
├── .env.example          # Optional local API port template (no secrets)
├── JUDGES.md             # 2-minute judge walkthrough & verified receipt tables
├── LICENSE               # MIT License
├── PROJECT_BRIEF.md      # Locked hackathon scope, trap fixes, and status log
├── SUBMISSION_KIT.md     # Draft X launch thread, video shot list & submission checklist
├── THREAT-MODEL.md       # Plain-English security protections & honest limitations
├── visibility.json       # Machine-readable field-by-field public vs. encrypted map
├── package.json          # Dependencies and scripts (dev, build, typecheck, test, census:pools)
├── vercel.json           # Vite build & SPA rewrite configuration
└── vite.config.ts        # Vite config supporting Zama Web Worker encryption bundle
```

**Files to read first:** [`JUDGES.md`](JUDGES.md) · [`THREAT-MODEL.md`](THREAT-MODEL.md) · [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) · [`src/components/ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx) · [`src/components/ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx) · [`scripts/build-pool-concentration.mjs`](scripts/build-pool-concentration.mjs)

## Run it locally

No API keys or wallets are required for the website, zero-wallet **Proofs & Limits** verifier, or tests.

```bash
git clone https://github.com/Fave-X/stockledger.git
cd stockledger
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

- Web app: `http://localhost:5173`
- Local Express API: `http://localhost:3001`
- Smart contract & FHE tests: `cd contracts && forge test -vv --no-dynamic-test-linking`
- Rebuild 475-pool census: `npm run census:pools`

### Optional settings (names only — never commit values)

Templates live in [`.env.example`](.env.example) and [`contracts/.env.example`](contracts/.env.example).

| Env variable | Location | Purpose |
|---|---|---|
| `PORT` | Root `.env` | Port for local Express API (default `3001`) |
| `BSC_TESTNET_RPC` | `contracts/.env` | BNB Testnet RPC URL override |
| `DEPLOYER_PRIVATE_KEY` | `contracts/.env` (git-ignored) | Re-run Chain 97 deploy/proof scripts |
| `DESK_PRIVATE_KEY` | `contracts/.env` (git-ignored) | Separate seller Desk wallet key for Chain 97 setup |
| `DESK_ADDRESS` | `contracts/.env` (git-ignored) | Public address of the separate seller Desk wallet |
| `ORACLE_UPDATER_PRIVATE_KEY` | GitHub Secrets / `contracts/.env` | Automated oracle price sync in `sync-oracle.yml` |

## Honest limits

- **Public metadata stays visible:** Wallet addresses, stock symbol (`cNVDAB`), block timestamps, and step counters are visible on BscScan.
- **Wrap & unwrap boundary:** Moving regular tokens into or out of `ERC7984ERC20Wrapper` reveals the amount once publicly; privacy protects pre-locked balances and steps afterwards.
- **Partial revocability:** Revoking an auditor rotates all `7` live handles and blocks future reads/updates, but values already unlocked earlier cannot be un-seen (owners can also call `ACL.invalidateDecryptionSignaturesBefore`).
- **Async 2-phase unwrap:** Turning wrapped private tokens back into regular tokens requires waiting for Zama's unlock server signature and claiming in a second step (tested in contracts/scripts, omitted from the main 3-step buying UI to keep demos reliable).
- **Real BNB `bStocks` multiplier (BEP-677):** Official `bStocks` track dividends and stock splits via a growing share multiplier, so mainnet requires a multiplier-aware wrapper instead of a fixed 1:1 wrapper.
- **Practice network mocks:** `MockNVDAB`, `USDCMock`, `cUSDCMock`, the pre-funded Desk wallet, and `StockPriceOracle` are testnet practice components; mainnet replaces the oracle updater with Chainlink Data Streams or Pyth.
- **Issuer freeze risk:** Private wrappers inherit underlying issuer compliance controls — for example, Circle froze roughly `$12.6M` inside a pooled confidential USDC contract in May 2026 under court order.

## License

[MIT License](LICENSE) — verify all contract addresses independently before sending real funds.
