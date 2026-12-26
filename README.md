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

StockLedger Confidential connects real tokenised-stock pool research (**BNB Stock Pools**) directly to a live encrypted buying desk (**Private Buy**) built on Zama privacy math on BNB Smart Chain Testnet (Chain ID 97). Zero-wallet live proofs, verified contracts, permission tests, and honest limits live under **Proofs & Limits**, alongside multi-chain exploration across **All Stocks**, **Trade Calculator**, **Compare Stocks**, and **Issuers & Chains**.

## At a glance

| | |
|---|---|
| **What it is** | Confidential multi-step stock buying desk + real BNB Chain pool-depth research terminal |
| **Who it's for** | Funds, DAOs, treasuries, and analysts buying tokenised stocks in shallow pools |
| **Live Chain 97 proof** | 3-step identical-trace receipts (`72` logs each, `12` gas diff) + 3-wallet ACL proof (`6/6` allowed, `6/6` refused, `7/7` handles rotated) |
| **Contracts** | 4 Sourcify `exact_match` contracts inheriting `ZamaMultiChainConfig` (ready for Chain ID 56) |
| **Pool census** | `475` unique deduplicated pools scanned (`872` deployments) · `66.3%` tiny/inactive dust · `$3,469` median pool |
| **BNB flagships** | `10` address-pinned official tokens (`NVDAB`, `TSLAB`, `GOOGLB`, `AAPLB`, `SPCXB`, `NVDAon`, `TSLAon`, `AAPLon`, `GOOGLon`, `MSFTon`) |
| **Try it** | [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) — **Private Buy** is ready on load; zero-wallet receipts live in **Proofs & Limits** |
| **Verification** | `forge test` (`12/12`), `npm run typecheck`, `npm run build`, live Chain 97 receipts |

**Reviewing with an AI assistant?** Every claim below links directly to the source file or live receipt that enforces it; jump to [Everything StockLedger does](#everything-stockledger-does), [Under the hood](#under-the-hood), [How StockLedger meets the hackathon](#how-stockledger-meets-the-hackathon), and the [Code map](#code-map).

## The problem

Tokenised stocks often look large by total minted supply, yet most trading pools holding them are small:

1. In our repeatable scan of `872` token deployments across BNB Chain, Solana, and Ethereum, we found `475` unique trading pools — `66.3%` hold under `$10K` or sit inactive, and the median pool holds only **`$3,469`** (compared to a `$90,987` average skewed by a few larger pools).
2. A buyer cannot clear a `$100K–$2M` stock order in one trade without moving the price sharply. They must split purchases across multiple steps over hours or days.
3. Free private submission routes on BNB Chain hide a single transaction **only until it lands**. As soon as Step 1 settles in public storage, watchers can see the buyer's growing token balance and bid up prices ahead of Steps 2 through 10.

## The idea

> **Private submission routes hide a trade until it lands. They do not hide your growing position afterwards. Encrypted math computes on persistent hidden state.**

StockLedger pairs two connected halves:

1. **BNB Leak Lab (why you must split):** Measures real BNB Chain `bStocks` and Ondo BSC pool depth (pinned strictly by exact contract address to block fake copycat tokens), exposes pool concentration, and simulates multi-step copy-trade drag.
2. **Confidential Desk (how you execute privately):** Lets a buyer lock a hidden total budget, per-step cap, and price-drift rule in the browser using `@zama-fhe/sdk`. Each buying step settles against a separate pre-funded seller `Desk` wallet holding real wrapped `cNVDAB`, using the exact same public fee and receipt-line count whether the step buys shares or quietly skips.

### Worked example: Plan `#1` on BNB Practice Network (`NVDAB`)

A buyer pre-locks `$100,000` in Zama's official `cUSDCMock` and sets three hidden rules against the `$141.38` reference price on `StockPriceOracle`:

- **Total hidden budget:** `$25,000`
- **Max per buying step:** `$15,000`
- **Max price rise allowed:** `2.00%`

| Step | Hidden Size | True Hidden Outcome | Public Gas | Receipt Lines | BscScan Receipt |
|---|---|---|---:|---:|---|
| Step 1 | `$10,000` | Bought shares (`$10K / $25K`) | `1,731,385` | `72` | [`0x5f3fe9...a8677`](https://testnet.bscscan.com/tx/0x5f3fe946d96557962ffca1cd3282d10e38a4d4cd1fa424c984340d1819fa8677) |
| Step 2 | `$10,000` | Bought shares (`$20K / $25K`) | `1,733,397` | `72` | [`0x3332e5...21943`](https://testnet.bscscan.com/tx/0x3332e576eb0191f9ae5347dac0a090571418df84d3c8972824520ec83fd21943) |
| Step 3 | `$10,000` | **Silent zero-fill** (would exceed `$25K`) | `1,733,409` | `72` | [`0xc8157d...b2091`](https://testnet.bscscan.com/tx/0xc8157d097efd46f772a413cad8a158fc3ba4ee2391c0960783f21d4e696b2091) |

Step 2 (buy) and Step 3 (silent skip) differ by **`12` gas (`0.0007%`)** and emit the exact same **`72` receipt lines**. When unlocked by the owner, the buyer holds `$80,000` `cUSDCMock`, `1,141.462724` `cNVDAB`, and `$20,000` spent.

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
| **`ConfidentialAccumulationProgram`** | [`0x97550E84...207440`](https://testnet.bscscan.com/address/0x97550E8418E12460FD6d6d518735eD5Fae207440) | Encrypted multi-step buying vault + auditor rotation | [`contracts/src/ConfidentialAccumulationProgram.sol`](contracts/src/ConfidentialAccumulationProgram.sol) |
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
| **Proofs &amp; Limits (zero wallet)** | Live Chain 97 readout, Plan `#1` 3-step receipt strip, 3-wallet ACL scorecard (`6/6` allowed, `6/6` refused), HCU cost table, Sourcify exact match table, honest limits, and expandable live feed status | [`MethodologyView.tsx`](src/components/MethodologyView.tsx) |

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
- Executes both `cUSDCMock` and `cNVDAB` transfers unconditionally, gating Desk share release on `FHE.eq(actualUsdc, execUsdc)`.

</details>

<details>
<summary><b>Live 3-wallet permission & rotation proof</b>: 6/6 allowed, 6/6 refused, 7/7 handles rotated</summary>

Executed by [`contracts/script/verify-phase4-3wallet.mjs`](contracts/script/verify-phase4-3wallet.mjs) and stored in [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json):
- Pre-grant: Auditor and Stranger both blocked (`NotEntitledError`).
- Active grant ([`0xadfe1d...d542`](https://testnet.bscscan.com/tx/0xadfe1d74224cbe302ea8922d22f14d4a5dc06e2ada8eb774522033b206dcd542)): Auditor reads `4/4` plan values; Stranger blocked `2/2`.
- Revoke & rotate ([`0x2e12fd...6fc5`](https://testnet.bscscan.com/tx/0x2e12fd4179552cc01e382e6ba416e431390d84d695237d5900a36f5d96bb6fc5)): all `7` user-facing handles change; Buyer reads `2/2` rotated values; revoked Auditor blocked `2/2`.

</details>

<details>
<summary><b>API & backend aggregation</b>: Express locally, Vercel Functions in production</summary>

Shared aggregator in [`server/services/aggregator.ts`](server/services/aggregator.ts) backs both [`server/index.ts`](server/index.ts) and [`api/`](api/) (`/api/overview`, `/api/health`, `/api/stocks`, `/api/stocks/:id`, `/api/refresh`) with a 5-minute cache and graceful baseline fallback.

</details>

## How StockLedger meets the hackathon

Built for the **BNB Chain Privacy Hackathon — Zama: Confidential Onchain Finance** track:

| Criterion | How StockLedger Answers It | Proof |
|---|---|---|
| **Essential privacy (breaks if public)** | Multi-step stock accumulation in shallow pools leaks growing balances even when using private submission routes | [`THREAT-MODEL.md`](THREAT-MODEL.md), [`BnbMarketLeakLabView.tsx`](src/components/BnbMarketLeakLabView.tsx) |
| **Ecosystem alignment** | Complements BNB Chain **CAS20** (launched Dec 9, 2026), the **BNB Chain Privacy Whitepaper** (Dec 14, 2026, noting visible atomic swaps need front-running protection), and **Zama Season 6** (Dec 15, 2026, confidential tokenised stocks & RWAs alongside stablecoin/treasury rails) | [`JUDGES.md`](JUDGES.md) |
| **Live technical quality** | `@fhevm/solidity@0.14.9` (`ZamaMultiChainConfig`), `@zama-fhe/sdk@3.10.0` (`bscTestnet` + `web()`), OpenZeppelin `ERC7984ERC20Wrapper`, 4 Sourcify `exact_match` contracts | [`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json) |
| **Build window & security** | First commit `ad0300c` on `2026-12-18` (after Dec 15 launch); `contracts/.env` never committed | `git log --reverse` |

## Code map

```text
stockledger/
├── .github/assets/       # Dark & light SVG README banners
├── api/                  # Vercel serverless handlers (/api/overview, /api/health, /api/stocks)
├── contracts/            # Foundry workspace (Zama FHEVM 0.14.9), tests, live proof scripts & deployments
│   ├── deployments/      # Verified Chain 97 addresses, Sourcify IDs, 3-clip & 3-wallet proofs
│   ├── script/           # Deploy scripts & live verification scripts (Phase 1, 2, 4)
│   ├── src/              # MockNVDAB, ConfidentialNVDAB, StockPriceOracle, ConfidentialAccumulationProgram
│   └── test/             # 12 Foundry tests including identical-trace gas/logs & HCU profiling
├── data/                 # Repeatable pool-concentration.json dataset
├── public/               # Static assets (favicon.svg)
├── scripts/              # Repeatable multi-chain pool census script (build-pool-concentration.mjs)
├── server/               # Express dev server, RPC/DexScreener/Yahoo adapters & aggregator
├── shared/               # Shared types & address-pinned multi-chain stock registry
├── src/                  # React 19 UI (ConfidentialDeskView, BnbMarketLeakLabView, charts, table)
├── JUDGES.md             # 2-minute judge walkthrough & verified receipt tables
├── PROJECT_BRIEF.md      # Locked hackathon scope, trap fixes, and build log
├── SUBMISSION_KIT.md     # Draft X launch thread, video shot list & submission checklist
├── THREAT-MODEL.md       # Plain-English security protections & honest limitations
├── visibility.json       # Machine-readable field-by-field public vs. encrypted map
├── package.json          # Dependencies and scripts (dev, build, typecheck, census:pools)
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
