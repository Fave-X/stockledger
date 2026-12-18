# StockLedger — Tokenised Stock Investigator

An on-chain investigative dashboard for tracking **tokenised stocks and ETFs** across issuers and blockchains — separating **issued supply** from **actual DEX trading volume** and **executable pool liquidity**.

## Why StockLedger?

Most dashboards only show market cap. For tokenised equities, those numbers tell very different stories:

- **Issued Supply (`totalSupply × price`)**: How many shares have been minted on-chain.
- **24h DEX Volume & Turnover**: Whether holders are actively trading or tokens are sitting idle in wallets.
- **On-Chain DEX Liquidity & $50K Slippage Proxy**: Whether trades can execute without steep price impact.
- **Transfer Restrictions**: Distinguishing permissionless AMM-traded deployments (e.g. Solana xStocks) from hybrid ERC-20s (Backed bTokens, Ondo Global Markets) and KYC-gated deployments (Dinari dShares).

## Tracked Issuers & Chains (v1)

- **xStocks (Backed on Solana, Token-2022)**: `NVDAx`, `TSLAx`, `AAPLx`, `SPYx`, `MSTRx`, `CRCLx`
- **Backed Finance bTokens (Ethereum, Gnosis, Base, Arbitrum)**: `bCSPX`, `bNVDA`, `bCOIN`
- **Ondo Global Markets (Ethereum)**: `NVDAon`, `TSLAon`, `SPYon`
- **Dinari dShares (Arbitrum, Ethereum — KYC-gated)**: `NVDA.d`, `SPY.d`

## Keyless Live Data Adapters

- **EVM Public RPCs**: `eth_call` (`totalSupply()`, `decimals()`) on Ethereum, Arbitrum, Base, and Gnosis.
- **Solana Public RPC**: `getTokenSupply` on Solana Mainnet.
- **DexScreener Public API**: `GET /token-pairs/v1/{chainId}/{tokenAddress}` for live USD price, 24h volume, buy/sell counts, and pool liquidity.
- **Graceful Snapshot Fallback**: Falls back to a baseline snapshot if an upstream RPC/API is unreachable, labeling each token's `supplySource` and `marketSource` transparently.

## Local Development

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Local Express API: `http://localhost:3001`

## Vercel Deployment

The `api/` directory contains Vercel serverless functions (`/api/overview`, `/api/health`, `/api/stocks`, `/api/stocks/[id]`, `/api/refresh`) configured via `vercel.json`.
