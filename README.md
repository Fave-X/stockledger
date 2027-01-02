<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset=".github/assets/banner-light.svg" />
      <img alt="StockLedger Confidential — Private multi-step equity accumulation and market structure desk" src=".github/assets/banner-light.svg" width="100%" />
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
    <a href="THREAT-MODEL.md">Threat Model</a> ·
    <a href="visibility.json">Visibility Map</a> ·
    <a href="https://github.com/Fave-X/stockledger">GitHub</a>
  </strong>
</p>

In our scan of `475` unique tokenised stock pools, `66.3%` sit tiny or inactive and the median pool holds just **`$3,469`**. Free private submission routes hide a single swap only until it lands — leaving multi-step buyers exposed to copy-traders. **StockLedger Confidential** connects real BNB pool-depth research (**BNB Stock Pools**) directly to an encrypted multi-step buying desk (**Private Buy**) powered by Zama privacy math on BNB Smart Chain Testnet (Chain ID 97), with zero-wallet receipts, verified contracts, and honest limits tucked cleanly under **Proofs & Limits**.

## At a glance

| | |
|---|---|
| **What it is** | Confidential multi-step stock buying desk + real BNB Chain pool-depth research terminal |
| **Who it's for** | Funds, DAOs, treasuries, and analysts buying tokenised stocks in shallow pools |
| **Live Chain 97 proof** | 3-step identical-trace receipts (`74` logs each, **`0` gas diff** on Step 2 vs. Step 3) + live `+3.00%` price-rise skip proof + 3-wallet ACL proof (`6/6` allowed, `6/6` refused, `7/7` handles rotated) + **zero-wallet live RPC verifier & downloadable PNG Proof Receipt Card** |
| **Contracts** | 4 Sourcify `exact_match` contracts inheriting `ZamaMultiChainConfig` (V2 Vault holds atomic Desk inventory; ready for Chain ID 56) |
| **Pool census** | `475` unique deduplicated pools scanned (`872` deployments) · `66.3%` tiny/inactive dust · `$3,469` median pool |
| **BNB flagships** | `10` address-pinned official tokens (`NVDAB`, `TSLAB`, `GOOGLB`, `AAPLB`, `SPCXB`, `NVDAon`, `TSLAon`, `AAPLon`, `GOOGLon`, `MSFTon`) |
| **Try it** | [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) — **Private Buy** is ready on load; zero-wallet receipts live in **Proofs & Limits** |
| **Verification** | `forge test` (`24/24`, incl. 2 fuzz suites), `npm test` (`13/13`), `npm run typecheck`, `npm run build`, live Chain 97 RPC receipts |

**Reviewing with an AI assistant?** Every claim below links directly to the source file or live receipt that enforces it; jump to [Everything StockLedger does](#everything-stockledger-does), [Under the hood](#under-the-hood), [How StockLedger meets the hackathon](#how-stockledger-meets-the-hackathon), and the [Code map](#code-map).

<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <img alt="StockLedger Confidential — Private Buy live screen" src=".github/assets/screen-private-buy.png" width="100%" />
  </a>
</p>

## The problem

Tokenised stocks often look large by total minted supply, yet most trading pools holding them are small:

1. In our repeatable scan of `872` token deployments across BNB Chain, Solana, and Ethereum, we found `475` unique trading pools — `66.3%` hold under `$10K` or sit inactive, and the median pool holds only **`$3,469`** (compared to a `$90,987` average skewed by a few larger pools).
2. A buyer cannot clear a `$100K–$2M` stock order in one trade without moving the price sharply. They must split purchases across multiple steps over hours or days.
3. Free private submission routes on BNB Chain hide a single transaction **only until it lands**. As soon as Step 1 settles in public storage, watchers can see the buyer's growing token balance and bid up prices ahead of Steps 2 through 10.

## The idea

> **Private submission routes and sealed-batch exchanges (like Unison) hide an order only until it lands. They do not hide your growing position afterwards. Encrypted math computes on persistent hidden state.**

| Approach | During Order | After Step 1 Settles |
|---|---|---|
| **Public BNB Pool** | Size & wallet visible | Balance climbs publicly; copycats front-run Steps 2–10 |
| **Private Route / Sealed Batch (e.g., Unison)** | Order hidden briefly (~300ms / until mined) | Balance still turns public right after Step 1 settles |
| **StockLedger Private Buy (Zama FHE)** | Size & rules locked in browser | Budget, step cap, price rule, spend & buy-vs-skip stay hidden **across every step** |

StockLedger pairs two connected halves:

1. **BNB Stock Pools (why you must split):** Measures real BNB Chain `bStocks` and Ondo BSC pool depth (pinned strictly by exact contract address to block fake copycat tokens), exposes pool concentration, and simulates 5-step public vs. private buying costs.
2. **Private Buy (how you execute privately):** Lets a buyer lock a hidden total budget, per-step cap, and price-drift rule in the browser using `@zama-fhe/sdk`. Each buying step settles atomically against vault-held Desk inventory of real wrapped `cNVDAB` (so buyers can never pay dollars for zero shares), emitting the exact same public fee and receipt-line count whether the step buys shares or quietly skips.

### Worked example: V2 Plan `#1` & Plan `#2` on BNB Practice Network (`NVDAB`)

A buyer pre-locks `cUSDCMock` (starting with `$80,000`) and sets three hidden rules against the live Yahoo Finance NVDA reference price (`$140.235`) on `StockPriceOracle`:

- **Total hidden budget:** `$25,000`
- **Max per buying step:** `$15,000`
- **Max price rise allowed:** `2.00%`

| Plan & Step | Hidden Rule Tested | True Hidden Outcome | Public Gas | Receipt Lines | BscScan Receipt |
|---|---|---|---:|---:|---|
| Plan `#1` · Step 1 | `$10,000` buy (`seq=1`) | Bought shares (`$10K / $25K`) | `1,741,255` | `74` | [`0xfe1305...8000f`](https://testnet.bscscan.com/tx/0xfe130550fcfef098313420628b295b46f468a601337af80645f2a233f378000f) |
| Plan `#1` · Step 2 | `$10,000` buy (`seq=2`) | Bought shares (`$20K / $25K`) | **`1,743,267`** | **`74`** | [`0x0ea034...f7a4b`](https://testnet.bscscan.com/tx/0x0ea034c33a42d36236e582050275093cd48023d75fa7eabb146396ab9d1f7a4b) |
| Plan `#1` · Step 3 | `$10,000` (over `$25K` cap, `seq=3`) | **Silent zero-fill** | **`1,743,267`** | **`74`** | [`0x08ce81...f3ae4`](https://testnet.bscscan.com/tx/0x08ce8152783e7d292609b04bcbca6319df5bcb1d4117b4276c41e84a95df3ae4) |
| Plan `#2` · Step 1 | Oracle jumped `+3.00%` (`>2.00%` cap) | **Silent zero-fill** (`$0` spent) | `1,741,807` | **`74`** | [`0x2462c0...ab9b8`](https://testnet.bscscan.com/tx/0x2462c0cbea5344d4dd145464de0e2e98ef8dbb6d99d34a7c11699846e82ab9b8) |

Step 2 (buy) and Step 3 (silent skip) differ by **`0` gas (`exact match`)** and emit the exact same **`74` receipt lines**. When unlocked by the owner, the buyer holds `$60,000` `cUSDCMock`, `1,284.080472` `cNVDAB`, and `$20,000` spent on Plan `#1` (`$0` spent on Plan `#2`).

<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <img alt="StockLedger Confidential — Live 3-Step Proof, 3-wallet permission matrix, and compute cost table" src=".github/assets/screen-proofs.png" width="100%" />
  </a>
</p>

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
    DSK["Separate Seller Desk Wallet\n50,000 wrapped cNVDAB"]
  end

  DEX --> CEN --> WEB
  RPC --> CEN
  WEB -->|"locked rules & steps"| VLT
  ORC -->|"plaintext price divisor"| VLT
  DSK -->|"real cNVDAB leg"| VLT
  VLT <-->|"EIP-712 signed unlocks"| REL
```

### Live Integrations & Verified Contracts

| Source / Contract | Endpoint or Address | Purpose | Code |
|---|---|---|---|
| **`ConfidentialAccumulationProgram` (V2)** | [`0xdc3266b4...93179`](https://testnet.bscscan.com/address/0xdc3266b43A87381189142C2436494C0826d93179) | Atomic vault-held Desk inventory, encrypted multi-step buying + auditor rotation | [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) |
| **`StockPriceOracle`** | [`0xA14F5315...956a44`](https://testnet.bscscan.com/address/0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44) | On-chain practice reference price board (never trusts caller calldata) | [`contracts/src/StockPriceOracle.sol`](contracts/src/StockPriceOracle.sol) |
| **`ConfidentialNVDAB` (`cNVDAB`)** | [`0x5bFe4098...49B73D`](https://testnet.bscscan.com/address/0x5bFe4098da470978D7558Bf80c61DA51CA49B73D) | OpenZeppelin `ERC7984ERC20Wrapper` (6 decimals) | [`contracts/src/ConfidentialNVDAB.sol`](contracts/src/ConfidentialNVDAB.sol) |
| **`ZamaCUSDCMock` (`cUSDCMock`)** | [`0xbD875FBC...eF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Official Zama confidential practice dollar wrapper | [`src/lib/confidentialDesk.ts`](src/lib/confidentialDesk.ts) |
| **BNB / EVM / Solana RPCs** | `publicnode.com` | Exact on-chain token supply across 6 chains | [`server/adapters/evmRpc.ts`](server/adapters/evmRpc.ts), [`server/adapters/solanaRpc.ts`](server/adapters/solanaRpc.ts) |
| **DexScreener Batch API** | `https://api.dexscreener.com/tokens/v1/{chain}` | Exact-address pool matching + `>3×` / `<0.33×` outlier filtering | [`server/adapters/dexScreener.ts`](server/adapters/dexScreener.ts) |
| **xStocks v2 & Yahoo Finance** | `api.xstocks.fi`, `query1.finance.yahoo.com` | Dynamic catalog + reference exchange quotes for spread (`bps`) | [`server/adapters/xstocksCatalog.ts`](server/adapters/xstocksCatalog.ts), [`server/adapters/tradfiQuotes.ts`](server/adapters/tradfiQuotes.ts) |

## Everything StockLedger does

<details>
<summary><b>Private Buy &amp; Proofs &amp; Limits</b>: Clean 3-step buying desk on load, zero-wallet judge proofs tucked cleanly in Info</summary>

Implemented in [`src/components/ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx), [`src/components/MethodologyView.tsx`](src/components/MethodologyView.tsx), and [`src/lib/confidentialDesk.ts`](src/lib/confidentialDesk.ts).

| Surface | What it does | Code |
|---|---|---|
| **Private Buy (default landing)** | Shows Steps 1–3 and **Unlock My Private Numbers** immediately (connect wallet, `$50K` play money setup, lock secret rules, buy a slice privately, unlock balances) | [`ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx) |
| **More options (collapsible)** | Tucks **Temporary Auditor Pass** (timed share + revoke/rotate all 7 codes) and **Try Peeking at Demo Plan #1** out of the main flow | [`ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx) |
| **Proofs &amp; Limits (zero wallet)** | **Shareable Proof Receipt Card** (`Plan #1`, `Plan #2`, `3-Wallet ACL`), **Verify Live on Chain 97** RPC button, **Live Ciphertext Inspector** (reads all 7 raw 32-byte handles from any plan), **Download Proof Card (PNG)**, HCU table, Sourcify exact match table, honest limits, and feed status | [`MethodologyView.tsx`](src/components/MethodologyView.tsx), [`ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx) |

</details>

<details>
<summary><b>BNB Stock Pools</b>: Address-pinned BNB stocks, 5-step public vs. private cost calculator, and expandable 475-pool census</summary>

Implemented in [`src/components/BnbMarketLeakLabView.tsx`](src/components/BnbMarketLeakLabView.tsx), [`scripts/build-pool-concentration.mjs`](scripts/build-pool-concentration.mjs), and [`data/pool-concentration.json`](data/pool-concentration.json).

| Surface | What it does |
|---|---|
| **Official BNB Chain Stocks** | Lists `5` official `bStocks` (`NVDAB`, `TSLAB`, `GOOGLB`, `AAPLB`, `SPCXB`) and `5` official Ondo BSC tokens (`NVDAon`, `TSLAon`, `AAPLon`, `GOOGLon`, `MSFTon`), pinned by contract address |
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
<summary><b>Branchless encrypted math & overflow safety</b>: Identical gas, identical logs, zero spoofed prices</summary>

Enforced in [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) and verified in [`contracts/test/ConfidentialAccumulationProgram.t.sol`](contracts/test/ConfidentialAccumulationProgram.t.sol):
- Reads reference prices solely from `StockPriceOracle` using public plaintext divisors (`FHE.div(euint128, uint128)`).
- Widens intermediate multiplication to `euint128` and caps budgets at `MAX_SAFE_BUDGET` (`$100M`).
- Pre-warms buyer token slots in `createProgram` (`_warmTokenSlots`) and adds a non-zero random 32-bit `spendSalt` to internal accumulators to prevent raw-zero handle collisions.
- Executes both `cUSDCMock` and `cNVDAB` transfers unconditionally, checking vault-held Desk stock balance (`shares <= vaultStockBal`) inside encrypted math *before* moving buyer dollars so buyers can never pay for zero shares.

</details>

<details>
<summary><b>Live 3-wallet permission & rotation proof</b>: 6/6 allowed, 6/6 refused, 7/7 handles rotated</summary>

Executed by [`contracts/script/verify-phase4-3wallet.mjs`](contracts/script/verify-phase4-3wallet.mjs) and stored in [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json):
- Pre-grant: Auditor and Stranger both blocked (`NotEntitledError`).
- Active grant ([`0xe3da31...1e4ce`](https://testnet.bscscan.com/tx/0xe3da31234d8342422a52dfc96d65ec750f2d65ed7faa0916b8f6ecdbcfc1e4ce)): Auditor reads `4/4` plan values; Stranger blocked `2/2`.
- Revoke & rotate ([`0xea4ec1...9f2c4`](https://testnet.bscscan.com/tx/0xea4ec18f76be2c741dccc1ff92ffe4d935d52ecb6783352b174981bd8069f2c4)): all `7` user-facing handles change; Buyer reads `2/2` rotated values; revoked Auditor blocked `2/2`.

</details>

<details>
<summary><b>API & backend aggregation</b>: Express locally, Vercel Functions in production</summary>

Shared aggregator in [`server/services/aggregator.ts`](server/services/aggregator.ts) backs both [`server/index.ts`](server/index.ts) and [`api/`](api/) (`/api/overview`, `/api/health`, `/api/stocks`, `/api/stocks/:id`, `/api/refresh`) with a 5-minute cache and graceful baseline fallback.

</details>

## How StockLedger meets the hackathon

Built for the **BNB Chain Privacy Hackathon — Zama: Confidential Onchain Finance** track (`$10,000 cUSDT` pool).

### Official Zama 5-Criterion Rubric Mapping

| Zama Rubric Criterion | How StockLedger Answers It | Proof |
|---|---|---|
| **Use Case (Value & Necessity)** | Private submission routes hide one swap only until it lands; shallow pools (`66.3%` tiny/inactive, `$3,469` median) force multi-step buys that expose growing positions unless state stays encrypted across steps | [`THREAT-MODEL.md`](THREAT-MODEL.md), [`BnbMarketLeakLabView.tsx`](src/components/BnbMarketLeakLabView.tsx) |
| **Confidentiality Design** | Encrypts `targetBudget`, `perClipCap`, `maxDeviationBps`, salted running totals, and `lastClip*` outcomes in `euint64`/`ebool`; enforces atomic Desk inventory + `FHE.select` dual-leg zero transfers (**`0` gas diff**, `74` logs each); rotates all `7` live handles on auditor revoke | [`ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol), [`visibility.json`](visibility.json) |
| **Functionality** | Deployed end-to-end on BNB Smart Chain Testnet (Chain ID 97) with `@fhevm/solidity@0.14.9` (`ZamaMultiChainConfig`), `@zama-fhe/sdk@3.10.0` (`bscTestnet` + `web()`), 4 Sourcify `exact_match` contracts, live Plan `#1` 3-step & Plan `#2` price-drift receipts, and live 3-wallet ACL test (`6/6` allowed, `6/6` refused) | [`JUDGES.md`](JUDGES.md), [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json) |
| **User Experience (UX)** | Opens directly on **Private Buy** with focused 3-tab menu (older multi-chain tools neatly tucked under collapsible **Market Explorer**), honest 4-prompt setup copy, inline encryption progress, stock-handoff notice, and a **shareable zero-wallet Proof Receipt Card with live Chain 97 RPC verification** inside **Proofs & Limits** | [`ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx), [`ProofReceiptCard.tsx`](src/components/ProofReceiptCard.tsx), [`MethodologyView.tsx`](src/components/MethodologyView.tsx) |
| **Mainnet Readiness** | Inherits `ZamaMultiChainConfig` (zero-rewrite move to Chain ID 56), `24/24` Foundry tests (incl. 2 fuzz suites) + `13/13` frontend tests + HCU benchmarks under caps, atomic vault-held Desk inventory (`withdrawDeskInventory`), 30-day live Yahoo Finance oracle sync + GitHub Action, `BEP-677` multiplier note, and May 2026 Circle `~$12.6M` freeze precedent disclosure | [`THREAT-MODEL.md`](THREAT-MODEL.md), [`ConfidentialAccumulationProgram.t.sol`](contracts/test/ConfidentialAccumulationProgram.t.sol) |

### What is Real vs. Practice Mock

| Component | Status | Details |
|---|---|---|
| Vault (V2), Oracle & `cNVDAB` wrapper | **Real (Chain 97)** | Deployed on BSC Testnet, verified Sourcify `exact_match` (`4/4`) |
| Browser encryption & live unlock server | **Real (Live)** | `@zama-fhe/sdk/web` Web Worker talking to `https://relayer.testnet.zama.org` |
| 3-step, price-drift & 3-wallet ACL receipts | **Real (On-Chain)** | Live BscScan tx hashes (`74` logs each, **`0` gas diff**; `6/6` allowed, `6/6` refused, `7/7` rotated) |
| Multi-chain pool scan & BNB flagship list | **Real (Market Data)** | `475` unique pools from DexScreener + public RPCs; `10` address-pinned official BNB contracts |
| `MockNVDAB`, `USDCMock`, `cUSDCMock`, Desk inventory | **Practice Mock** | 6-decimal testnet tokens & vault-held Desk shares (no real money; avoids real `BEP-677` multiplier drift) |
| `StockPriceOracle` price board | **Practice Mock** | Synced from live Yahoo Finance NVDA quotes (30-day window + automated workflow); mainnet uses Chainlink Data Streams or Pyth |
| Copy-trade `%` drift in 5-step calculator | **Illustrative Scenario** | User-selectable `0%`, `1.5%`, or `3.0%` scenarios applied on top of real measured pool sizes |

### Build-Window, Ecosystem Alignment & AI Disclosure

- **Ecosystem timing:** Complements BNB Chain **CAS20** (Dec 9, 2026), the **BNB Chain Privacy Whitepaper** (Dec 14, 2026, noting visible atomic swaps need front-running protection), and **Zama Season 6** (Dec 15, 2026, confidential tokenised stocks & RWAs).
- **Eligibility audit:** Clean build-window commit history starting `2026-12-18 19:04:42 +0100` (`ad0300c`) — `0` pre-window commits (hackathon opened Dec 15, 2026 12:00 UTC), and `contracts/.env` never touched git history.
- **AI assistance disclosure:** Built solo with AI coding assistance for scaffolding, tests, documentation drafts, and browser checks, alongside human product design, live Chain 97 execution, and independent verification of every contract, receipt, and number.

## Code map

```text
stockledger/
├── .github/
│   ├── assets/           # Mercury V2 Swiss SVG banners + live UI screenshots
│   └── workflows/        # Scheduled Chain 97 oracle price sync workflow (sync-oracle.yml)
├── api/                  # Vercel serverless handlers (/api/overview, /api/health, /api/stocks)
├── contracts/            # Foundry workspace (Zama FHEVM 0.14.9), tests, live proof scripts & deployments
│   ├── deployments/      # Verified Chain 97 addresses, Sourcify IDs, 3-clip & 3-wallet proofs
│   ├── script/           # Deploy scripts & live verification scripts (Phase 1, 2, 4)
│   ├── src/              # MockNVDAB, ConfidentialNVDAB, StockPriceOracle, ConfidentialAccumulationProgram
│   └── test/             # 24 Foundry tests (incl. 2 fuzz suites, identical-trace gas/logs & HCU profiling)
├── data/                 # Repeatable pool-concentration.json dataset
├── public/               # Static assets (favicon.svg, og-card.png social preview card)
├── scripts/              # Repeatable multi-chain pool census script (build-pool-concentration.mjs)
├── server/               # Express dev server, RPC/DexScreener/Yahoo adapters & aggregator
├── shared/               # Shared types & address-pinned multi-chain stock registry
├── src/                  # React 19 UI (ConfidentialDeskView, ProofReceiptCard, BnbMarketLeakLabView, charts, table)
├── tests/                # Frontend unit tests (simulator math, outlier filter, plan bounds, evidence invariants)
├── JUDGES.md             # 2-minute judge walkthrough & verified receipt tables
├── PROJECT_BRIEF.md      # Locked hackathon scope, trap fixes, and build log
├── SUBMISSION_KIT.md     # Draft X launch thread, video shot list & submission checklist
├── THREAT-MODEL.md       # Plain-English security protections & honest limitations
├── visibility.json       # Machine-readable field-by-field public vs. encrypted map
├── package.json          # Dependencies and scripts (dev, build, typecheck, test, census:pools)
├── vercel.json           # Vite build & SPA rewrite configuration
└── vite.config.ts        # Vite config supporting Zama Web Worker encryption bundle
```

**Files to read first:** [`JUDGES.md`](JUDGES.md) · [`THREAT-MODEL.md`](THREAT-MODEL.md) · [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) · [`src/components/ConfidentialDeskView.tsx`](src/components/ConfidentialDeskView.tsx) · [`scripts/build-pool-concentration.mjs`](scripts/build-pool-concentration.mjs)

## Run it locally

No API keys are required for the website, Judge Preview, or public API.

```bash
git clone https://github.com/Fave-X/stockledger.git
cd stockledger
npm install
npm run dev
```

- Web app: `http://localhost:5173`
- Local Express API: `http://localhost:3001`

### Verification & contract commands

```bash
npm run typecheck
npm test
npm run build
npm run census:pools
cd contracts && forge test -vv --no-dynamic-test-linking
```

### Optional settings (names only — never commit values)

| Env variable | Location | Purpose |
|---|---|---|
| `PORT` | Root `.env` | Port for local Express API (default `3001`) |
| `DEPLOYER_PRIVATE_KEY` | `contracts/.env` (git-ignored) | Needed only to re-run live Chain 97 deploy/proof scripts |
| `DESK_PRIVATE_KEY` | `contracts/.env` (git-ignored) | Separate seller Desk wallet key for live Chain 97 setup |
| `DESK_ADDRESS` | `contracts/.env` (git-ignored) | Public address of the separate seller Desk wallet |

## Honest limits

- **Public metadata stays visible:** Wallet addresses, stock symbol (`cNVDAB`), block timestamps, and step counters are visible on BscScan.
- **Wrap & unwrap boundary:** Moving regular tokens into or out of `ERC7984ERC20Wrapper` reveals the amount once publicly; privacy protects pre-locked balances and steps afterwards.
- **Partial revocability:** Revoking an auditor rotates all `7` live handles and blocks future reads/updates, but values already unlocked earlier cannot be un-seen (owners can also call `ACL.invalidateDecryptionSignaturesBefore`).
- **Async 2-phase unwrap:** Turning wrapped private tokens back into regular tokens requires waiting for Zama's unlock server signature and claiming in a second step (tested in contracts/scripts, omitted from the main 3-step buying UI to keep demos reliable).
- **Real BNB `bStocks` multiplier (BEP-677):** Official `bStocks` track dividends and stock splits via a growing share multiplier, so mainnet requires a multiplier-aware wrapper instead of a fixed 1:1 wrapper.
- **Practice network mocks:** `MockNVDAB`, `USDCMock`, `cUSDCMock`, the pre-funded Desk wallet, and `StockPriceOracle` are testnet practice components; mainnet replaces the oracle updater with Chainlink Data Streams or Pyth.
- **Issuer freeze risk:** Private wrappers inherit underlying issuer compliance controls — for example, Circle froze roughly `$12.6M` inside Zama's pooled confidential USDC contract in May 2026 under court order.

## License

MIT — verify all contract addresses independently before sending real funds.
