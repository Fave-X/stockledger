# StockLedger Confidential — Project Brief (Locked V2)

## 1. Hackathon & Track
- **Event:** BNB Chain Privacy Hackathon (HackQuest)
- **Track:** Zama — Confidential Onchain Finance
- **Window:** Dec 15, 2026 (12:00 UTC) – Jan 15, 2027 (23:59 UTC)
- **Internal Early Target:** Jan 14, 2027 (>= 24h early)
- **Eligibility:** First commit `ad0300c` on `2026-12-18 19:04:42 +0100` (inside build window; zero `.env` or keys in git history).

## 1B. Refined Build Phases (4 Traps Addressed)
- **Phase 1 — DONE (Dec 25, 2026):** Foundry + `@fhevm/solidity@0.14.9` + OZ `ERC7984ERC20Wrapper` (`cNVDAB`, 6 decimals) deployed & Sourcify-verified on Chain 97; live online unlock of `1,000 cNVDAB` via `@zama-fhe/sdk@3.10.0` (`relayer.testnet.zama.org`); live stranger refusal (`NotEntitledError`); all 4 tokens confirmed 6 decimals; official `100,000 cUSDCMock` wrapped & unlocked; `contracts/.env` verified git-ignored.
- **Phase 2 — DONE (Dec 29, 2026):** V2 `ConfidentialAccumulationProgram` deployed & Sourcify `exact_match` (`0xdc3266b4...93179`) with atomic vault-held Desk inventory, `0`-indexed `clipSeq`, `24/24` Foundry tests (incl. 2 fuzz suites), live 3-clip proof (`0` gas diff on Step 2 vs. Step 3, `74` logs each), and live `+3.00%` price-drift skip proof (Plan `#2`).
- **Phase 3 — DONE (Dec 29–30, 2026):** Half 2 Private Buy UI + Half 1 BNB Stock Pools (`475`-pool census + 5-step calculator + `10` address-pinned BNB tokens) + read-only Auditor View auto-detection, Disconnect button, and `grantAuditor` hardening.
- **Phase 4 — LIVE (Jan 2, 2027):** Live 3-wallet proof (`6/6` allowed, `6/6` refused, `7/7` handles rotated), `THREAT-MODEL.md`, `visibility.json`, `JUDGES.md`, refreshed `README.md`, **Shareable Proof Receipt Card + Live Chain 97 RPC Verifier & Ciphertext Inspector**, and `public/og-card.png` social preview card. Next user-side steps: record ≤3-min demo video (Jan 13) and submit all 4 HackQuest links (Jan 14).

## 2. Core Thesis (Beats Private RPCs Cleanly)
> "Private RPCs hide the transaction until it is mined. They do not hide the position afterward. FHE computes on persistent confidential state."

We **do not** pitch hiding a single swap from front-running (free private RPCs like 48 Club, PancakeSwap Private RPC, Merkle, BlockRazor, and bloXroute already cover that on BSC under BEP-322).

Instead, **StockLedger Confidential** is a two-part product:
1. **Public Market-Structure Engine (Why You Must Slice):**
   - Macro concentration receipt covering 1,000+ indexed tokenized-stock pools (TrueHold Dec 3, 2026 benchmark: 3,820 tokenized stocks, 3,796 pools, ~$213.7M total TVL, ~$56K average pool depth, ~80%+ dust).
   - Live direct RPC depth & parity gaps for flagship BSC bStocks (`NVDAb`, `GOOGLb`, `AAPLb`, `TSLAb`, `SPCXb`) filtering out copycat scams.
   - Multi-clip copy-trade leak simulator showing how even private RPC clips expose progressive wallet accumulation.
2. **Confidential Accumulation Program (BSC Testnet, Chain ID 97):**
   - `MockNVDAB.sol` (clean non-multiplier 6-decimal demo token) wrapped with official OpenZeppelin `ERC7984ERC20Wrapper` (`ConfidentialNVDAB.sol` / `cNVDAB`) inheriting `ZamaMultiChainConfig`.
   - `StockPriceOracle.sol`: on-chain reference price (explicitly labeled testnet mock; never trusts caller-supplied price calldata; Chainlink/Pyth for mainnet).
   - `ConfidentialAccumulationProgram.sol`: starts from pre-shielded `cUSDCMock` and a funded desk inventory of `cNVDAB` (honestly framed as an OTC/issuer execution rail, not a DEX pool). Stores encrypted `targetBudget`, `perClipCap`, `maxDeviationBps`, and salted `accumulatedSpend` (`euint64` with `euint128` overflow protection).
   - `executeClip(...)` evaluates all conditions branchlessly in FHE using plaintext oracle divisors and executes both ERC-7984 legs unconditionally with `FHE.select`-zeroed amounts when skipped/capped.
   - Selective-visibility Auditor Pass: contract-enforced expiry + `ACL.invalidateDecryptionSignaturesBefore` + `FHE.add(handle, 0)` rotation on revoke for future updates.

## 3. Verified BSC Testnet (Chain ID 97) Protocol Addresses
Source: `https://github.com/zama-ai/protocol-registry/blob/main/testnet.md`
- `BNB_TOKEN_WRAPPER_REGISTRY`: `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43`
- `BNB_CONFIDENTIAL_USDC_MOCK` (`cUSDCMock`): `0xbD875FBC6048461f703691793049Da082CeF9e78`
- `BNB_HANDLE_ALLOWER`: `0x623BaB595de4493e0d3C9E5b18a16dD6C74A95aF`
- `BNB_ACL_HOST`: `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`
- `BNB_FHEVM_EXECUTOR`: `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08`
- `BNB_HCU_LIMIT`: `0x7bDfa66E82659de3e47C6bc69E97B82f7142441E`
- `BNB_INPUT_VERIFIER`: `0xDd378841F0125656b97818d9d371e1027Df4c424`
- `BNB_KMS_VERIFIER`: `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`
- `BNB_PROTOCOL_CONFIG`: `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED`

## 4. Technical Stack (Verified Dec 2026)
- Contracts: Foundry `v1.11.0`, `solc 0.8.24`, `evm_version = "cancun"`, `forge-std@v1.11.0`, `encrypted-types@v0.4.0`, `zama-ai/fhevm-forge@v0.14.1`, `@fhevm/solidity~0.14.9` (`ZamaMultiChainConfig`), `OpenZeppelin/openzeppelin-contracts@v5.3.0`, `OpenZeppelin/openzeppelin-confidential-contracts@v0.6.0-rc.0` (`ERC7984ERC20Wrapper`).
- Frontend SDK: `@zama-fhe/sdk@3.9.2+` (`bscTestnet` + `web()`). Never use deprecated `@zama-fhe/relayer-sdk`.

## 5. Four Killed Pitfalls & Mandatory Honest Limitations
1. **No single-order MEV pitch** (free BEP-322 private RPCs already handle single swaps).
2. **Wrap/unwrap boundary leak:** ERC-20 -> ERC-7984 wrapping emits public `transferFrom(amount)` and unwrapping triggers public KMS decryption. Always demo from pre-shielded wallets and disclose this boundary.
3. **No fake DEX-vs-mock slippage claims:** Desk settlement is framed honestly as an OTC/issuer execution rail.
4. **BEP-677 share-multiplier awareness:** Real BSC `bStocks` (`NVDAB`, `GOOGLb`, `TSLAB`, etc.) use an on-chain share multiplier (`Tokens x Multiplier = Shares Owned`). Testnet wraps clean non-multiplier 6-decimal `mNVDAB`; mainnet readiness requires a multiplier-aware wrapper.
5. **Other mandatory disclosures:** Public metadata (wallet, ticker, timestamp), partial revocability of historical `FHE.allow` handles, asynchronous 2-phase unwrap latency, testnet mock oracle/desk liquidity, and inherited issuer-freeze risk (citing Circle's May 2026 ~$12.6M court-order freeze of Zama's pooled cUSDC).
