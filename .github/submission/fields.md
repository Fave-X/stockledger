# HackQuest Submission Fields — StockLedger Confidential

Event: **BNB Chain Privacy Hackathon** (HackQuest)  
Track: **Zama — Confidential Onchain Finance** (`$10,000 cUSDT` pool)  
Cutoff: **January 15, 2027 (23:59 UTC)** · Target submit: **January 14, 2027**

> Field character limits on HackQuest were not published as fixed API caps (`NOT FOUND`); tagline is kept well under `200` characters.

## Project Name
StockLedger Confidential

## Tagline (155 chars)
Confidential multi-step tokenised stock buying on BNB Chain using Zama FHE — backed by 475 real pools, 0 gas diff, 74 identical logs, and 4/4 Sourcify code.

## Track
Zama — Confidential Onchain Finance

## Mandatory Links (4 required by HackQuest)
1. **GitHub Repository:** https://github.com/Fave-X/stockledger
2. **Live App Website:** https://stockledger-tracker.vercel.app
3. **AI Reviewer Full Docs (`llms-full.txt`):** https://stockledger-tracker.vercel.app/llms-full.txt (index: https://stockledger-tracker.vercel.app/llms.txt)
4. **Demo Video (<= 3 min):** _[OWNER ACTION: record on Jan 13, upload Public/Unlisted, paste link here]_
5. **X (Twitter) Launch Thread:** _[OWNER ACTION: publish Jan 14 using `SUBMISSION_KIT.md`, paste link here]_

## Short Problem Summary (407 chars)
In our repeatable scan of 872 tokenised stock deployments (475 unique pools), 66.3% sit tiny or inactive and the median pool holds just $3,469. Large buyers cannot clear orders in one swap, so they split buys into steps. Free private submission routes and 300ms sealed batches hide a single order only until it lands — leaving the buyer's growing balance exposed on-chain so copy-traders front-run Steps 2–10.

## Short Solution Summary
StockLedger pairs real BNB Chain pool-depth intelligence (10 address-pinned official stocks + 5-step public vs. private cost calculator) with an encrypted multi-step buying vault on BSC Testnet (Chain ID 97) powered by Zama FHEVM (`@fhevm/solidity@0.14.9` + `@zama-fhe/sdk@3.10.0`). Budgets, step caps, price guards, running totals, and buy-vs-skip outcomes stay encrypted across every step. Real users never publish receipts; our **Zero-Leak Blind Verification Card** lets judges verify live via BNB Testnet RPC that Plan #1 Step 2 (buy) and Step 3 (silent $0 skip) share `0` gas diff, `74` logs each, and only scrambled 32-byte ciphertext handles.

## Real vs. Practice Mock Disclosure
- **Real:** 4 Sourcify `exact_match` contracts deployed on Chain 97, live browser Web Worker encryption, live Zama unlock server, live Plan #1 / Plan #2 / 3-wallet ACL receipts, 475-pool DexScreener + RPC census, 10 address-pinned official BNB stocks.
- **Practice mocks:** `MockNVDAB`, `USDCMock`, `cUSDCMock`, vault-held practice Desk inventory, Yahoo-synced `StockPriceOracle` price board, and illustrative copy-trade `%` drift scenarios.

## Cover Image
`public/og-card.png` (1200×630 blind zero-leak card) and `.github/assets/screen-private-buy.png` + `.github/assets/screen-proofs.png`.
