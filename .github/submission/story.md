# StockLedger Confidential — Submission Story

## The Problem
Tokenised stocks look deep by total minted supply, yet most liquidity pools holding them are small. Across 872 deployments and 475 unique pools we scanned, 66.3% hold under $10K or sit inactive, and the typical pool holds only **$3,469**. A fund or treasury cannot clear a $100K–$2M buy in one swap, so it must split orders across days. Free private submission routes and 300ms sealed-batch auctions only hide a single order until it lands; the moment Step 1 settles, the buyer's growing balance appears publicly and copy-traders front-run Steps 2 through 10.

## What We Built
**StockLedger Confidential** connects two halves on BNB Smart Chain Testnet (Chain ID 97):
1. **BNB Stock Pools:** Address-pinned official BNB stocks (`bStocks` + Ondo BSC), a repeatable 475-pool census, and a 5-step public vs. private cost calculator.
2. **Private Buy (Zama FHEVM):** An encrypted multi-step stock buying vault (`ConfidentialAccumulationProgram` V2) where total budget, max per buy, price-rise rule, salted running totals, and buy-vs-skip outcomes stay encrypted on-chain across every step against atomic vault-held Desk inventory.

## Zero-Leak Proof (Real Users Never Publish Receipts)
Watchers on BscScan see only scrambled 32-byte ciphertext handles, identical `74` logs per step, and **`0` gas difference** between a live buy and a silent `$0` skip (`1,743,267` gas each on Plan #1 Step 2 vs. Step 3). Plan #2 proves a `+3.00%` oracle jump above a hidden `2.00%` cap quietly skips with `74` logs. Three live wallets prove `6/6` allowed, `6/6` refused (`NotEntitledError`), and `7/7` handles rotated on auditor revoke.

Judges can verify everything with **zero wallet** under **Proofs & Limits**:
- Click **Verify Live on Chain 97** (queries BNB Testnet RPC directly)
- Toggle between **Public Chain View (Blind)** (default) and **Reveal Owner's Test Key (Benchmark Plan #1)**
- Use **Inspect Live Handles** to read all 7 raw 32-byte encrypted codes from any live plan

## Honest Limits
Wallet address, stock ticker, timestamp, and one-time wrap/unwrap amounts stay public; historical handles decrypted before revocation cannot be un-seen; real BNB `bStocks` require a BEP-677 dividend-multiplier wrapper before mainnet; testnet uses practice tokens and a Yahoo-synced oracle updater; confidential wrappers inherit underlying issuer freeze controls (e.g., Circle's May 2026 `~$12.6M` freeze precedent).

## Links
- Live App: https://stockledger-tracker.vercel.app
- AI Reviewer Full Reference: https://stockledger-tracker.vercel.app/llms-full.txt
- GitHub: https://github.com/Fave-X/stockledger
- Vault V2 (Sourcify `exact_match`): https://testnet.bscscan.com/address/0xdc3266b43A87381189142C2436494C0826d93179
