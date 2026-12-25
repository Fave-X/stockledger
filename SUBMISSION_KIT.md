# StockLedger Confidential — Submission Kit (Drafts Only)

Target early submission: **January 14, 2027** (24+ hours before the January 15, 2027 23:59 UTC deadline).  
Demo video recording date: **January 13, 2027**.

---

## 1. HackQuest 4-Link Submission Checklist

- [ ] **1. Public GitHub repo:** `https://github.com/Fave-X/stockledger`
- [ ] **2. Live deployed web app:** `https://stockledger-tracker.vercel.app`
- [ ] **3. X launch thread:** draft below (post and paste live URL)
- [ ] **4. Demo video (≤ 3 minutes):** shot list & plain-English script below (record Jan 13)

---

## 2. X Launch Thread (Slop-Checked Draft)

> Checked against `launch-promo/references/slop-check.md`: no generic openers, no emoji bullets, no cliché contrasts, no hype filler, real numbers verified against Chain 97 receipts and `data/pool-concentration.json`, 3 relevant tags only (`@zama`, `@BNBCHAIN`, `#ZamaDeveloperProgram`).

**Tweet 1 (main post — 1 link):**
Most tokenised stock pools on BNB Chain are too thin for a single big buy.

We scanned 872 deployments and indexed 475 unique pools. 66.3% sit tiny or inactive, and the median pool holds $3,469.

So we built StockLedger Confidential on BNB Testnet with @zama.

https://stockledger-tracker.vercel.app

**Tweet 2 (why private submission isn't enough):**
Private submission routes hide a trade until it lands. They do not hide your growing balance afterwards.

If a buyer splits a $250K order into steps, every mined step tells watchers what they are buying. Copy-traders run ahead of steps 2 through 10.

**Tweet 3 (live Chain 97 proof):**
Our vault locks total budget, step cap, price rule, and running total using @zama privacy math on @BNBCHAIN Testnet (Chain 97).

Live Plan #1 receipts:
- Step 1 ($10K buy): 1,731,385 gas, 72 logs
- Step 2 ($10K buy): 1,733,397 gas, 72 logs
- Step 3 ($10K silent skip): 1,733,409 gas, 72 logs

A 12-gas gap between buying and skipping.

**Tweet 4 (3-wallet permission & rotation proof):**
We tested 3 live wallets against Plan #1 on Chain 97:
- Buyer allowed after revoke (2/2)
- Temporary auditor allowed during window (4/4)
- Revoked auditor blocked after rotating all 7 codes (3/3)
- Unauthorized stranger blocked (3/3)

6/6 allowed. 6/6 refused. 4/4 contracts Sourcify exact match.

**Tweet 5 (honest limits + ask):**
What stays public: wallet address, stock symbol, timestamp, and one-time wrap/unwrap amounts. Real BNB bStocks also need a BEP-677 multiplier-aware wrapper for mainnet.

Zero-wallet Judge Preview is live. If you track RWAs or build on #ZamaDeveloperProgram, open Plan #1 receipts and try breaking our threat model.

---

## 3. Demo Video Shot List & Script (Target: 2:35, Max 3:00)

Record on **January 13, 2027** with real live BNB Testnet BscScan tabs pre-opened.

| Time | On Screen | Plain-English Narration |
|---|---|---|
| `0:00 – 0:25` | **BNB Leak Lab** → Pool concentration bars (`475` pools, `66.3%` dust, `$3,469` median) | "If you look at tokenised stocks by total supply, the market looks huge. But when we scanned 872 stock deployments, 66% of the 475 pools we found were tiny or inactive, and the median pool held just $3,469." |
| `0:25 – 0:50` | **BNB Leak Lab** → Select `NVDAB`, `$250K` order, `1.5% / step` copy-trade simulator | "A big buyer has to split that purchase into steps. Free private submission routes hide a trade only until it lands. Once Step 1 settles in public, everyone sees your balance growing and bids up Steps 2 through 5." |
| `0:50 – 1:15` | Click **Confidential Desk** (Judge Preview, zero wallet) → point to Live Chain Readout (`$141.38`, Seller Desk `50,000 cNVDAB`, `4/4 exact match`) | "That is why we built StockLedger Confidential on BNB Testnet with Zama privacy math. You can inspect everything here with no wallet. Behind the scenes, a separate Seller Desk wallet holds 50,000 real wrapped practice Nvidia shares." |
| `1:15 – 1:50` | Show **Live 3-Step Proof** strip → click into Step 2 (`0x3332e5...`) and Step 3 (`0xc8157d...`) BscScan tabs side-by-side | "Here is real Plan #1: a hidden $25,000 budget. Steps 1 and 2 bought $10,000 each. Step 3 would go over the cap, so it silently skipped at zero. On BscScan, Step 2 and Step 3 both show 72 receipt lines and differ by just 12 gas." |
| `1:50 – 2:15` | Show **Who Can Read Locked Numbers** (`6/6 permitted`, `6/6 refused`, `7/7 rotated`) → open `revokeAuditor` receipt briefly | "We also tested three live wallets. An approved auditor could read all four numbers during their time window. After we clicked revoke, all seven codes rotated on-chain. The buyer kept reading; the revoked auditor and a random stranger were both blocked." |
| `2:15 – 2:35` | Show **Honest Limits** card & live app URL | "We stay honest about limits: wallet addresses, stock symbols, and one-time wrap amounts stay public, and real BNB bStocks need a multiplier-aware wrapper before mainnet. Try the live preview at stockledger-tracker.vercel.app." |
