<p align="center">
  <a href="https://stockledger-tracker.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset=".github/assets/banner-light.svg" />
      <img alt="StockLedger — On-chain tokenised stock investigator" src=".github/assets/banner-light.svg" width="100%" />
    </picture>
  </a>
</p>

<h1 align="center">StockLedger</h1>

<p align="center">
  <strong>Investigate real on-chain equity activity, TradFi spreads, and execution depth across issuers and chains.</strong>
</p>

<p align="center">
  <strong>
    <a href="https://stockledger-tracker.vercel.app">Open the app</a> ·
    <a href="https://stockledger-tracker.vercel.app/api/overview">Live API</a> ·
    <a href="https://stockledger-tracker.vercel.app/api/health">Adapter health</a> ·
    <a href="https://github.com/Fave-X/stockledger">GitHub</a>
  </strong>
</p>

StockLedger separates **issued on-chain supply** from **actual DEX trading volume**, **executable pool liquidity**, and **live TradFi reference spreads** across 140+ tokenised stocks, ETFs, and pre-IPO shares (159+ on-chain deployments) on Solana, Ethereum, Gnosis, Base, and Arbitrum. It surfaces the overview dashboard, an interactive Execution Lab ($5K–$1M slippage simulator + HHI fragmentation score), cross-issuer underlying comparisons, chain and issuer breakdowns, live adapter health diagnostics, and one-click verifiable Markdown research briefs—with zero API keys required.

## At a glance

| | |
|---|---|
| **What it is** | On-chain investigative terminal for tokenised equities and ETFs |
| **Who it's for** | RWA analysts, DeFi traders, issuer teams, and market-structure researchers |
| **Coverage** | 140+ underlying stocks, ETFs & pre-IPO shares · 159+ deployments · 5 issuers · 5 blockchains |
| **Core metrics** | Issued supply, 24h DEX volume, daily turnover %, pool liquidity, `vs. TradFi` spread (bps), HHI fragmentation, `$5K–$1M` slippage |
| **Keyless data** | Public EVM RPCs (`publicnode.com`), Solana Mainnet RPC, xStocks v2 catalog, DexScreener batch API, Yahoo Finance quote feed |
| **Provenance** | Every token labels `supplySource` (`rpc` / `snapshot`) and `marketSource` (`dexscreener` / `snapshot`) explicitly |
| **Live app** | [stockledger-tracker.vercel.app](https://stockledger-tracker.vercel.app) |
| **Verification** | `npm run typecheck`, `npm run build`, live `/api/overview` & `/api/health` endpoints |

**Reviewing with an AI assistant?** Every claim below links directly to the source file that implements it; jump to [Everything StockLedger does](#everything-stockledger-does), [Under the hood](#under-the-hood), and the [Code map](#code-map).

## The problem

Most on-chain asset dashboards rank tokenised stocks by market cap (total minted supply). For equities, that number frequently misleads:

1. A token can show tens of millions in minted supply while generating almost zero secondary trading volume because shares sit in custody or treasury wallets.
2. When the same underlying equity (`MSFT`, `NVDA`, `SPY`, `TSLA`) is issued across multiple protocols and blockchains, liquidity fragments across pools with sharply different trading depths and price impacts.
3. On-chain prices can drift dozens or hundreds of basis points away from traditional exchange reference prices—especially outside US market hours or on shallow AMMs.
4. Compliance-gated deployments (KYC whitelisted ERC-20s) show zero public AMM liquidity, which looks identical to "no demand" unless transfer models are separated explicitly.

## The idea

StockLedger treats every tokenised stock deployment as an **investigable market venue** rather than a static market-cap row:

- Fetch authoritative circulating supply straight from chain RPCs.
- Fetch live pool-level DEX pricing, volume, transactions, and liquidity in batches.
- Compare on-chain spot prices against live TradFi equity reference quotes in basis points (`bps`).
- Classify every deployment into an activity regime (**Active**, **Quiet**, **Thin depth**, or **Dormant**) and simulate exact execution slippage for any trade from `$5K` to `$1M`.

### Worked example: Microsoft (`MSFT`)

On a live snapshot from [`/api/overview`](https://stockledger-tracker.vercel.app/api/overview):

| Deployment | Chain & Model | Supply | Spot Price | 24h DEX Vol | Regime |
|---|---|---:|---:|---:|---|
| `MSFTx` | Solana (Token-2022, permissionless) | 104,968 sh | `$457.84` | `$21,985` | Liquid / Active pool routing |
| `MSFTon` | Ethereum (ERC-20, hybrid) | 3,116 sh | `$454.05` | `$53` | Quiet / low DEX velocity |

Supply tells you `MSFTx` holds ~34× more shares than `MSFTon`. Volume and Execution Lab tell you where a `$50K` order can actually exit without steep price impact, and `vs. TradFi` shows how tightly each venue tracks `MSFT` on NASDAQ.

## How it works

```mermaid
flowchart LR
  subgraph Sources["Keyless Live Sources"]
    CAT["xStocks v2 Catalog"]
    SOL["Solana RPC (getMultipleAccounts)"]
    EVM["EVM RPCs (batched eth_call)"]
    DEX["DexScreener (/tokens/v1)"]
    YF["Yahoo Finance Quotes"]
  end

  subgraph Backend["Vercel Serverless / Express API"]
    AGG["aggregator.ts\n5-min cache + fallback"]
    MET["metrics.ts\nRegime + slippage engine"]
    API["/api/overview · /api/health\n/api/stocks · /api/stocks/:id"]
  end

  subgraph UI["React 19 + Motion + Anime.js"]
    OV["Overview & Live Tape"]
    LAB["Execution Lab"]
    DOS["Dossier Drawer & Brief Export"]
  end

  CAT --> AGG
  SOL --> AGG
  EVM --> AGG
  DEX --> AGG
  YF --> AGG
  AGG --> MET --> API --> OV
  API --> LAB
  API --> DOS
```

### Live Data Sources

| Source | Endpoint / Protocol | Purpose | Code |
|---|---|---|---|
| **xStocks v2 Catalog** | `https://api.xstocks.fi/api/v2/public/assets` | Dynamic Solana Token-2022 listings & official token logos | [`server/adapters/xstocksCatalog.ts`](server/adapters/xstocksCatalog.ts) |
| **Solana Mainnet RPC** | `https://solana-rpc.publicnode.com` | Batched `getMultipleAccounts` (`10`-mint chunks) for exact SPL supply | [`server/adapters/solanaRpc.ts`](server/adapters/solanaRpc.ts) |
| **EVM Public RPCs** | `publicnode.com` (Ethereum, Arbitrum, Base, Gnosis) | Batched JSON-RPC `eth_call` (`totalSupply()`) | [`server/adapters/evmRpc.ts`](server/adapters/evmRpc.ts) |
| **DexScreener Batch API** | `https://api.dexscreener.com/tokens/v1/{chain}` | Liquidity-weighted USD price, 24h volume, buys/sells, top 8 pools (`30`-addr chunks) | [`server/adapters/dexScreener.ts`](server/adapters/dexScreener.ts) |
| **Yahoo Finance Quotes** | `https://query1.finance.yahoo.com/v8/finance/chart` | Keyless TradFi equity reference prices for `vs. TradFi` spread (`bps`) | [`server/adapters/tradfiQuotes.ts`](server/adapters/tradfiQuotes.ts) |
| **Snapshot Fallback** | Local baseline JSON | Used only when an upstream feed is unreachable; labeled per token | [`server/data/fallbackSnapshot.ts`](server/data/fallbackSnapshot.ts) |

## Everything StockLedger does

<details>
<summary><b>Overview & Live Tape</b>: Macro KPIs, scrolling ticker ribbon, trajectory chart, and matrix scatter</summary>

Implemented across [`src/App.tsx`](src/App.tsx), [`src/components/SignalStrip.tsx`](src/components/SignalStrip.tsx), [`src/components/LiveTapeRibbon.tsx`](src/components/LiveTapeRibbon.tsx), [`src/components/SupplyVolumeChart.tsx`](src/components/SupplyVolumeChart.tsx), and [`src/components/SupplyVolumeMatrix.tsx`](src/components/SupplyVolumeMatrix.tsx).

| Surface | What it displays | Code |
|---|---|---|
| **Live tape** | Infinite marquee of the top 25 most actively traded deployments; hover pauses, click opens dossier | [`LiveTapeRibbon.tsx`](src/components/LiveTapeRibbon.tsx) |
| **Signal strip** | Issued supply (dark card with cursor spotlight), 24h DEX volume, DEX liquidity, idle/gated share | [`SignalStrip.tsx`](src/components/SignalStrip.tsx) |
| **Supply vs. trading volume** | `7D` / `30D` lime-shaded trajectory curve + `Matrix` log-log scatter with `1%` & `10%` turnover diagonals | [`SupplyVolumeChart.tsx`](src/components/SupplyVolumeChart.tsx) |
| **Activity signals** | Auto-flags largest live TradFi depeg (`bps`), dormant/gated supply, and highest-turnover token | [`ActivitySignalsPanel.tsx`](src/components/ActivitySignalsPanel.tsx) |
| **Motion toggle** | Explicit `Motion: On / Off` switch in header overriding OS reduced-motion defaults | [`TopBar.tsx`](src/components/TopBar.tsx) |

</details>

<details>
<summary><b>Execution Lab</b>: Cross-venue slippage simulator ($5K–$1M) and HHI liquidity fragmentation</summary>

Implemented in [`src/components/ExecutionLabView.tsx`](src/components/ExecutionLabView.tsx).

| Capability | Detail |
|---|---|
| **Stock selector** | Quick pills for top multi-issuer equities (`MSFT`, `NVDA`, `SPY`, `TSLA`, `GOOGL`, `AMZN`, `META`, `QQQ`) plus dropdown for all 132 stocks |
| **Trade size slider** | Continuous `$5K–$1M` slider + presets (`$10K`, `$25K`, `$50K`, `$100K`, `$250K`, `$500K`, `$1M`) |
| **Impact simulation** | Constant-product single-sided depth approximation `trade / (poolLiquidity / 2 + trade)` |
| **Best Venue badge** | Highlights lowest-slippage deployment in electric lime and computes total friction vs. TradFi (`bps`) |
| **Fragmentation HHI** | Computes Herfindahl-Hirschman Index (`0–10,000`) for both issued supply and DEX liquidity |

</details>

<details>
<summary><b>Ledger Table & Dossier Drawer</b>: Search, FLIP sorting, CSV export, slippage gauge, and Copy Brief</summary>

Implemented in [`src/components/LedgerTable.tsx`](src/components/LedgerTable.tsx) and [`src/components/TokenDossierDrawer.tsx`](src/components/TokenDossierDrawer.tsx).

| Feature | Detail |
|---|---|
| **Global `/` search** | Filters all 150 deployments by ticker, company name, issuer, or contract address |
| **Regime filter tabs** | Sliding obsidian indicator across `All`, `Active`, `Quiet`, `Thin`, and `Dormant` |
| **Pagination** | `25` / `50` / `All` selector keeping table animations smooth on large catalogs |
| **CSV export** | One-click download of filtered rows (`stockledger-tokens.csv`) |
| **vs. TradFi column** | Color-coded basis-point spread pill relative to live exchange quote |
| **Copy Brief button** | Copies a timestamped Markdown investigation memo with explorer link and data provenance |
| **$50K Stress Gauge** | Visual color-coded bar estimating exit slippage on the deepest public pool |

</details>

<details>
<summary><b>By Stock, Issuers, Chains & Sources</b>: Fragmentation comparisons and live adapter health</summary>

Implemented in [`src/components/UnderlyingComparisonView.tsx`](src/components/UnderlyingComparisonView.tsx), [`src/components/DistributionPanel.tsx`](src/components/DistributionPanel.tsx), [`src/components/ChainFeedPanel.tsx`](src/components/ChainFeedPanel.tsx), and [`src/components/MethodologyView.tsx`](src/components/MethodologyView.tsx).

| View | Purpose |
|---|---|
| **By Stock** | Groups sibling deployments by underlying equity (`NVDA`, `MSFT`, `SPY`, etc.) to expose share splits |
| **Issuers** | Compares share of issued supply vs. share of 24h DEX volume across xStocks, Backed, Ondo, Dinari, and PreStocks (Anthropic, OpenAI, SpaceX, Anduril, Kalshi, Polymarket, Figure AI, Neuralink, Oura) |
| **Chains** | Compares Solana, Ethereum, Gnosis, Base, and Arbitrum supply vs. trading volume |
| **Sources & Notes** | Live RPC/API latency table from `/api/health`, framework notes, and institutional pipeline (NYSE on Avalanche) |

</details>

## Under the hood

<details>
<summary><b>Aggregation & caching</b>: Deduplicated multi-chain registry, batched fetching, and 5-minute TTL</summary>

[`server/services/aggregator.ts`](server/services/aggregator.ts) merges the curated anchor registry ([`shared/registry.ts`](shared/registry.ts)) with live [`fetchXstocksCatalog()`](server/adapters/xstocksCatalog.ts) results deduplicated by `${chainId}:${address.toLowerCase()}`. It runs Solana `getMultipleAccounts` (`10`-mint chunks), batched EVM `eth_call`, DexScreener `/tokens/v1` (`30`-address chunks), and Yahoo Finance quotes concurrently via `Promise.all`, caches the response for `5` minutes (`CACHE_TTL_MS`), and coalesces concurrent refreshes with `inFlightRefresh`.

</details>

<details>
<summary><b>Activity classification & TradFi spread math</b>: Transparent formulas, zero black boxes</summary>

[`server/services/metrics.ts`](server/services/metrics.ts) computes:
- `turnoverRatio = volume24hUsd / issuedValueUsd`
- `liquidityDepthRatio = liquidityUsd / issuedValueUsd`
- `estSlippage50kPct = Math.min(99.9, (50000 / (topPoolLiqUsd / 2)) * 100)`
- `spreadBps = ((priceUsd - tradFiPriceUsd) / tradFiPriceUsd) * 10000` (computed in [`aggregator.ts`](server/services/aggregator.ts))
- Regimes: `dormant` (KYC-gated with `<$5K` pool or negligible volume/liquidity), `active-trading` (`turnover >= 3%` & `liq >= $150K`), `thin-depth` (high turnover or volume on `<$75K–$150K` depth), and `liquid-quiet` (`liq >= $75K`, modest turnover).

</details>

<details>
<summary><b>Serverless & local API parity</b>: Shared aggregator behind Vercel Functions and Express</summary>

Both local development ([`server/index.ts`](server/index.ts)) and Vercel production ([`api/`](api/)) invoke the exact same functions in [`server/services/aggregator.ts`](server/services/aggregator.ts). Relative imports across `api/`, `server/`, and `shared/` use `.js` specifiers for native Node ESM resolution on Vercel.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/overview` | `GET` | Full summary, tokens, `byChain`, `byIssuer`, `byUnderlying` (`?refresh=1` bypasses cache) |
| `/api/health` | `GET` | Live latency probe across all 8 data adapters |
| `/api/stocks` | `GET` | Filterable list (`?chain=`, `?issuer=`, `?regime=`) |
| `/api/stocks/:id` | `GET` | Single token dossier + sibling deployments of the same underlying stock |
| `/api/refresh` | `POST` | Forces a fresh upstream sync |

</details>

## Code map

```text
stockledger/
├── .github/assets/       # Dark & light SVG README banners
├── api/                  # Vercel serverless route handlers (_types, health, overview, refresh, stocks/)
├── public/               # Static assets (favicon.svg)
├── server/
│   ├── adapters/         # xstocksCatalog, solanaRpc, evmRpc, dexScreener, tradfiQuotes
│   ├── data/             # Honest baseline snapshot fallback
│   ├── services/         # aggregator.ts & metrics.ts
│   └── index.ts          # Local Express dev server (port 3001)
├── shared/               # Shared TypeScript types & curated multi-issuer registry
├── src/
│   ├── api/              # Typed frontend API client
│   ├── components/       # Sidebar, TopBar, LiveTapeRibbon, SignalStrip, ExecutionLabView, charts, table, drawer
│   ├── utils/            # USD, percent, bps, address, and regime formatters
│   ├── App.tsx           # Root shell, MotionConfig, and AnimatePresence view routing
│   └── index.css         # Design tokens, layout, live tape & pulse keyframes
├── index.html            # Entry HTML, fonts, and favicon link
├── package.json          # Dependencies and npm scripts
├── tsconfig*.json        # Split app + node TypeScript project configs
├── vercel.json           # Vite output directory and SPA rewrite rules
└── vite.config.ts        # Vite config with /api proxy to localhost:3001
```

**Files to read first:** [`shared/registry.ts`](shared/registry.ts) · [`server/services/aggregator.ts`](server/services/aggregator.ts) · [`server/services/metrics.ts`](server/services/metrics.ts) · [`src/components/ExecutionLabView.tsx`](src/components/ExecutionLabView.tsx) · [`src/components/TokenDossierDrawer.tsx`](src/components/TokenDossierDrawer.tsx)

## Run it locally

No API keys or external accounts are required.

```bash
git clone https://github.com/Fave-X/stockledger.git
cd stockledger
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- Local Express API: `http://localhost:3001`

### Verification commands

```bash
npm run typecheck
npm run build
```

### Optional settings

| Env variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Port for the local Express API server |

## Honest limits

- **Public AMM focus:** KYC-gated tokens (e.g. Dinari dShares) settle through issuer orderbooks rather than public DEX pools, so zero DEX liquidity reflects transfer restrictions—not zero demand.
- **No holder concentration yet:** Public RPCs provide exact circulating `totalSupply()` without API keys, but top-10 wallet concentration and peer-to-peer transfer velocity require indexed archive data.
- **TradFi quote coverage:** Keyless Yahoo Finance reference quotes cover 30 flagship US equities and ETFs and fall back to `—` gracefully if rate-limited.
- **Trajectory curve:** The `7D` / `30D` chart shows an anchored curve shaped around the live aggregate supply and volume; full time-series persistence requires an external database (not yet attached in v1).
- **Slippage model:** The Execution Lab uses a constant-product `x*y=k` proxy on the deepest single pool rather than multi-pool smart order routing or concentrated-liquidity tick math.
- **Upcoming venues:** The planned NYSE tokenised stock venue on Avalanche is listed as institutional pipeline context only and has no live on-chain data feed yet.

## License

MIT — verify contract addresses independently on block explorers before executing any transaction.
