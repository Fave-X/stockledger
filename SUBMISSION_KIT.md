# StockLedger Confidential — 10/10 Win Playbook & Submission Kit

Track: **Zama — Confidential Onchain Finance** (`$10,000 cUSDT` pool)  
Event: **BNB Chain Privacy Hackathon** (HackQuest)  
Today: **January 2, 2027**

---

## 1. Event Clock & Hard Deadlines

| Date | Milestone | Days From Dec 26 | Status |
|---|---|---:|---|
| Dec 15, 2026 (12:00 UTC) | Hackathon window opened | — | Verified (`ad0300c` on Dec 18) |
| Dec 26, 2026 | Working live app + Chain 97 proofs + beginner UI complete | `0` | **Done** (`b697935`) |
| Dec 29, 2026 – Jan 2, 2027 | V2 atomic vault (`0` gas diff), Auditor UX fixes, OG card, Proof Receipt Card & live RPC verifier | `1–7` | **Done** |
| Jan 2 – Jan 10, 2027 | Real domain, 5–10 real Chain 97 testers, community posts | `7–15` | **Open (user-side)** |
| **Jan 11, 2027** | **Code freeze** — no new features, demo path only | `16` | Planned |
| **Jan 13, 2027** | **Record the 2:35 demo video twice** (verify public/unlisted) | `18` | Planned |
| **Jan 14, 2027** | **Submit all 4 HackQuest links (24h+ early)** | `19` | Target |
| Jan 15, 2027 (23:59 UTC) | Official HackQuest deadline (Jan 16, 00:59 WAT) | `20` | Hard cutoff |
| Jan 22, 2027 (23:59 UTC) | Judging closes | `27` | — |

---

## 2. Five-Beat Story Demo Script (Target: 2:35, Max 3:00)

Async judging rule: **judges watch the video first and read the README second.** No cinematic intro, no feature tour — lead with one named buyer, one real problem, and one unforgettable "aha" moment.

| Beat | Time | On Screen | Plain-English Narration |
|---|---|---|---|
| **1. The Problem** | `0:00 – 0:25` | **BNB Stock Pools** → Official BNB Chain Stocks table (`NVDAB`, `TSLAB`, `GOOGLB`, `NVDAon`) + quick peek at `475` pools (`66.3%` tiny/inactive, `$3,469` median) | "Maya manages a small fund that wants to buy $250,000 of Nvidia stock on BNB Chain. She opens the stock pools and discovers a trap: across 475 real pools we scanned, 66% are tiny or inactive, and the typical pool holds just $3,469." |
| **2. The Before** | `0:25 – 0:55` | **BNB Stock Pools** → 5-Step Calculator (`NVDAB`, `$250K`, `1.5%` price jump per step) | "Maya cannot buy $250K in one swap. Even if she uses a free private submission route for every step, that only hides each trade until it lands. As soon as Step 1 settles, her growing public balance tips off copy-traders who bid up Steps 2 through 5." |
| **3. The Trigger** | `0:55 – 1:25` | **Private Buy** → show Steps `1`, `2`, `3` cleanly (no wallet clutter) + **Unlock My Private Numbers** | "So Maya opens StockLedger Private Buy. Using pre-locked practice dollars and Zama privacy math on BNB Testnet, she locks three secret rules right in her browser: $25K total budget, $15K max per buy, and a 2% price-rise cap. Then she buys $10K at a time from a separate Seller Desk holding 50,000 real wrapped practice Nvidia shares." |
| **4. The "Aha!"** | `1:25 – 2:10` | **Proofs & Limits** → side-by-side BscScan tabs for V2 Step 2 (`0x0ea034...`) & Step 3 (`0x08ce81...`), then **Who Can Read Locked Numbers** | "Watch what happens on V2 Plan #1. Steps 1 and 2 bought $10,000 each. Step 3 would cross her $25,000 limit, so it quietly sent zero dollars. Look at BscScan: Step 2 and Step 3 both show 74 receipt lines and the exact same 1,743,267 gas — zero difference. We even bumped the price 3% on Plan #2 above her hidden 2% rule and it quietly skipped too. And with three live wallets, an approved auditor read 4 of 4 values during their pass, then got blocked after we revoked and rotated all 7 codes — 6 of 6 allowed, 6 of 6 blocked." |
| **5. The Close** | `2:10 – 2:35` | **Proofs & Limits** → Verified Contracts (`4/4 exact match`) + Honest Limits + live URL | "We are upfront about limits: wallet addresses, stock symbols, and one-time wrap amounts stay public, and real BNB bStocks need a dividend-multiplier wrapper before mainnet. All four contracts are Sourcify exact-match verified on Chain 97. Try it yourself at our live link." |

**Recording checklist (Jan 13):**
- Record **twice** on the exact browser window at `1280×720` or `1920×1080` with pre-opened BscScan tabs.
- Speak clearly in one quiet take (or clean voiceover). Zero dead pauses while waiting on a wallet popup.
- Upload to YouTube or Loom as **Public** or **Unlisted** (never Private — a private video scores zero).
- Open the video link in an incognito window to verify playback before pasting into HackQuest.

---

## 3. 19-Day Pre-Judging Distribution Plan (No Slop)

Judges and sponsors trust projects they already saw people use before judging starts.

### A. Real Domain (5 minutes — replaces free `*.vercel.app`)
1. Buy a short clean domain on Namecheap (e.g., `stockledger.xyz` or `stockledger.app`, often `$2–$10` first year).
2. In Vercel (`stockledger-tracker` → **Settings → Domains**), add the domain and copy the single DNS record to Namecheap.
3. Keep `stockledger-tracker.vercel.app` redirecting cleanly to the new domain, and swap the link in `README.md`, `JUDGES.md`, and HackQuest.

### B. Get 5–10 Real Chain 97 Testers
- Share the live **Private Buy** link in the **BNB Privacy Hackathon Telegram/Discord** and **Zama Discord**.
- Ask builders to run one `$10,000` practice step (takes ~2 minutes with free practice BNB) and tell you one thing that felt confusing.
- Log the **real** live plan count shown on **Proofs & Limits** (already `4` plans on Dec 26!) — never inflate user numbers.

### C. Three Slop-Checked X Posts (Drafts Only — Review Before Posting)

> Checked against `launch-promo/references/slop-check.md`: specific first lines, real verified numbers, zero emoji bullets, zero cliché contrasts, zero hype filler, max 3 relevant tags.

**Post 1 — Dec 28 (Market data insight + real tester invite):**
Most tokenised stock pools on BNB Chain are too thin for one big buy.

We scanned 872 stock deployments and indexed 475 unique pools. 66.3% sit tiny or inactive, and the typical pool holds $3,469.

That is why we built a live private multi-step buying desk on BNB Testnet with @zama. Looking for 5 builders to run a free practice buy and tell us what breaks.

https://stockledger-tracker.vercel.app

**Post 2 — Jan 4 (Live receipt proof):**
Step 2 bought $10,000 of practice Nvidia shares. Step 3 hit the hidden $25,000 budget and sent $0.

On BscScan Testnet, both transactions emitted 74 receipt lines and used the exact same 1,743,267 gas (0 gas difference).

Free private submission routes and 300ms sealed batches hide a trade until it lands. Encrypted state keeps the growing balance hidden after it lands. Building on @BNBCHAIN for #ZamaDeveloperProgram.

**Post 3 — Jan 14 (Final launch thread — paste live link into HackQuest):**
- **Tweet 1:**
  Most tokenised stock pools on BNB Chain cannot handle a single big buy.

  Across 475 pools we scanned, 66.3% sit tiny or inactive and the median pool holds $3,469. StockLedger Confidential lets buyers split purchases into hidden steps on BNB Testnet with @zama.

  https://stockledger-tracker.vercel.app
- **Tweet 2:**
  Private submission routes hide a trade until it lands. They do not hide your growing balance afterwards.

  Split a $250K order into 5 public buys and copy-traders spot Step 1 immediately.
- **Tweet 3:**
  Live V2 Plan #1 receipts on @BNBCHAIN Testnet (Chain 97):
  - Step 1 ($10K buy): 1,741,255 gas, 74 logs
  - Step 2 ($10K buy): 1,743,267 gas, 74 logs
  - Step 3 ($10K silent skip): 1,743,267 gas, 74 logs

  0 gas difference between buying and skipping. Plan #2 (+3% jump > hidden 2% rule) also silently skipped with 74 logs.
- **Tweet 4:**
  We also ran 3 live wallets against Plan #1:
  - Buyer unlocked rotated values after revoke (2/2)
  - Approved auditor unlocked during timed pass (4/4)
  - Revoked auditor blocked after rotating all 7 codes (3/3)
  - Stranger blocked (3/3)

  4/4 contracts Sourcify exact match.
- **Tweet 5:**
  Honest limits: wallet address, stock symbol, and one-time wrap amounts stay public. Real BNB bStocks also need a BEP-677 multiplier-aware wrapper before mainnet.

  Zero-wallet proofs live under Proofs & Limits. If you build on #ZamaDeveloperProgram, open Plan #1 receipts and try breaking our threat model.

---

## 4. Bounty Stacking Decision

- **Locked track:** **Zama — Confidential Onchain Finance (`$10,000 cUSDT`)**.
- **Why we do NOT stack other partner bounties onto this repo:** AnomaPay, Nym, NEAR Intents, Shielded Labs, Flap, Four.meme, Privacy Pools, and Hinkal each expect their own protocol to be load-bearing. Bolting on a decorative API call wastes judge attention and gets penalized as bounty-stuffing. Every line of StockLedger Confidential serves Zama's exact thesis.

---

## 5. Judge Q&A Cheat Sheet (Know Your Core 20%)

Short, plain-English 2-sentence answers if a judge asks about your core contract:

1. **Why isn't a free private RPC enough on BNB Chain?**
   A private RPC hides a single trade only until it gets mined. As soon as Step 1 settles, your public balance grows and copy-traders front-run Steps 2 through 10 — encrypted math keeps the balance and budget hidden afterwards.
2. **Why do Step 2 (buy) and Step 3 (skip) have the same logs and nearly identical gas?**
   We never revert or use an `if` branch on encrypted checks — both legs (`cUSDCMock` and `cNVDAB`) always run, sending `0` when skipped. Plus `createProgram` calls `_warmTokenSlots` so Step 1 doesn't pay a cold-slot fee surprise. On V2, live Plan #1 Step 2 (buy) and Step 3 (silent skip) used the exact same `1,743,267` gas (`0` gas difference) and `74` logs each.
3. **What is `spendSalt` and why is it there?**
   Because encrypted handles are deterministic, adding a transfer to a raw zero accumulator can accidentally produce the same handle as a token balance update and leak state. Adding a random non-zero 32-bit `spendSalt` keeps internal plan totals separate from raw token handles.
4. **How do you stop a stolen frontend from faking the stock price?**
   `executeClip` never accepts a price argument from the caller. It reads exclusively from the on-chain `StockPriceOracle` contract (with a staleness check) and divides by that public price (`FHE.div(euint128, uint128)`), which also satisfies Zama's plaintext-divisor rule.
5. **Can a revoked auditor still read old numbers?**
   Honest answer: yes for historical handles they already unlocked — on-chain `FHE.allow` grants cannot be erased retroactively. Calling `revokeAuditor` rotates all 7 live handles so the revoked auditor is blocked from reading any new state or future step updates (and owners can also call `ACL.invalidateDecryptionSignaturesBefore`).
6. **What breaks if you wrap real BNB `bStocks` today?**
   Real BNB `bStocks` adjust dividends and stock splits via an on-chain BEP-677 share multiplier, so a fixed 1:1 `ERC7984ERC20Wrapper` would slowly drift out of sync. On Chain 97 we wrap clean 6-decimal `MockNVDAB`, and mainnet requires a multiplier-aware wrapper.

---

## 6. 16-Point Pre-Submission Failure Scorecard

| # | Check | Status | Notes |
|---|---|---|---|
| 1 | No scope creep — one sharp core demo | **PASS** | Single contract `ConfidentialAccumulationProgram.sol` + clean 3-step `Private Buy` |
| 2 | Problem pitched before solution | **PASS** | `README.md` opens with `66.3%` dust / `$3,469` median pool data |
| 3 | One clear "aha" moment (not a feature tour) | **PASS** | 5-beat script centers on Step 2 buy vs. Step 3 silent `$0` skip (`0` gas diff) |
| 4 | Core demo works without fragile live WiFi | **PASS** | Pre-settled Plan `#1` receipts + cached `475`-pool scan + `Proofs & Limits` |
| 5 | Built directly against Zama's 5-criterion rubric | **PASS** | Mapped explicitly in `README.md` and `JUDGES.md` |
| 6 | All 4 HackQuest links accounted for | **OPEN** | Repo & app live; video (Jan 13) + X thread (Jan 14) remaining |
| 7 | Video matches real working product | **OPEN** | Record twice on **Jan 13** using Beat 1–5 script |
| 8 | Visible UI (not backend-heavy) | **PASS** | Live screenshots in `README.md`, beginner-friendly **Private Buy** UI |
| 9 | Builder can explain the core 20% | **PASS** | 6-question Judge Q&A cheat sheet above |
| 10 | Submitted early with verified public links | **OPEN** | Target **Jan 14** (24h+ before Jan 15, 23:59 UTC) |
| 11 | Clean build-window commit history | **PASS** | `21+` commits starting Dec 18 (`> Dec 15`), `0` pre-window, `0` secrets |
| 12 | Organizers' exact phrases & AI disclosure | **PASS** | All 5 Zama rubric phrases + Real vs. Mocked + AI disclosure in `README.md` |
| 13 | Uses newest stack (`@fhevm/solidity@0.14.9`, `@zama-fhe/sdk@3.10.0`, `ZamaMultiChainConfig`) | **PASS** | Verified `4/4` Sourcify `exact_match` |
| 14 | Non-generic polished UI | **PASS** | Clean custom design system, zero clutter, verified live with `0` console errors |
| 15 | Real domain + dedicated X account | **OPEN** | Buy a short Namecheap domain & attach to Vercel before Jan 14 |
| 16 | Real users & community visibility before judging | **OPEN** | Post Dec 28 / Jan 4 updates & invite 5–10 testers on Chain 97 |
