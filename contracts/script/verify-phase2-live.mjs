import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  formatUnits,
  http,
  parseAbi,
  parseEventLogs,
  parseGwei,
  stringToHex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet as viemBscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as zamaBscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "..", ".env");

const RPC_URL = process.env.BSC_TESTNET_RPC || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const MOCK_NVDAB = "0x076548BdcB7036D192F9BD54b70A80e362B1Cd03";
const CONFIDENTIAL_NVDAB = "0x5bFe4098da470978D7558Bf80c61DA51CA49B73D";
const USDC_MOCK = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const CUSDC_MOCK = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const ORACLE_ADDRESS = "0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44";
const VAULT_ADDRESS = process.env.VAULT_ADDRESS || "";

const LEGACY_GAS_PRICE = parseGwei("1");
const FOREVER_UINT48 = 281474976710655; // type(uint48).max
const DESK_STOCK_SEED = 50_000_000_000n; // 50,000 cNVDAB
const MIN_BUYER_CUSDC = 40_000_000_000n; // $40,000 cUSDCMock needed
const TOPUP_BUYER_USDC = 50_000_000_000n; // $50,000 top-up if low
const TARGET_BUDGET = 25_000_000_000n; // $25,000 hidden target
const PER_CLIP_CAP = 15_000_000_000n; // $15,000 hidden clip cap
const MAX_DEV_BPS = 200n; // 2.00%
const CLIP_10K = 10_000_000_000n; // $10,000 clip
const ZERO_HANDLE = "0x0000000000000000000000000000000000000000000000000000000000000000";

const erc20Abi = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

const cStockAbi = parseAbi([
  "function wrap(address to, uint256 amount) returns (bytes32)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
]);

const cUsdcAbi = parseAbi([
  "function wrap(address to, uint256 amount) returns (bytes32)",
  "function isOperator(address holder, address spender) view returns (bool)",
  "function setOperator(address operator, uint48 until)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
]);

const oracleAbi = parseAbi([
  "function getPrice(address token) view returns (uint64 price6, uint64 updatedAt)",
  "function setPrice(address token, bytes32 symbol, uint64 price6)",
]);

const vaultAbi = parseAbi([
  "event ProgramCreated(uint256 indexed programId, address indexed owner, uint64 anchorPrice6)",
  "event ClipProcessed(uint256 indexed programId, address indexed owner, uint64 indexed clipSeq, uint64 oraclePrice6)",
  "function deskInventoryReady() view returns (bool)",
  "function createProgram(bytes32 encTargetBudget, bytes32 encPerClipCap, bytes32 encMaxDeviationBps, bytes inputProof) returns (uint256 programId)",
  "function executeClip(uint256 programId, bytes32 encClipUsdc, bytes inputProof)",
  "function getProgramMeta(uint256 programId) view returns (address owner, address auditor, uint64 auditorExpiresAt, uint64 anchorPrice6, uint64 clipSeq, bool active)",
  "function getProgramHandles(uint256 programId) view returns (bytes32 targetBudget, bytes32 perClipCap, bytes32 maxDeviationBps, bytes32 reportedSpend, bytes32 lastClipUsdc, bytes32 lastClipShares, bytes32 lastClipFilled)",
]);

function parseEnv(raw) {
  const map = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    map[key] = val;
  }
  return map;
}

function normalizePk(pk, label) {
  if (!pk) throw new Error(`${label} missing from contracts/.env`);
  const prefixed = pk.startsWith("0x") ? pk : `0x${pk}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    throw new Error(`${label} is not a valid 32-byte hex private key`);
  }
  return prefixed;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendAndWait(publicClient, walletClient, params, label) {
  const hash = await walletClient.writeContract({
    ...params,
    gasPrice: LEGACY_GAS_PRICE,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    throw new Error(`${label} reverted: ${hash}`);
  }
  return { hash, receipt };
}

async function waitForDecrypt(label, fn, attempts = 6, delayMs = 3000) {
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i < attempts) await sleep(delayMs);
    }
  }
  throw new Error(`${label} failed after ${attempts} attempts: ${lastError?.message ?? String(lastError)}`);
}

async function main() {
  if (!/^0x[0-9a-fA-F]{40}$/.test(VAULT_ADDRESS)) {
    throw new Error("Set VAULT_ADDRESS env var to the deployed V2 vault address");
  }

  const env = parseEnv(fs.readFileSync(envPath, "utf8"));
  const buyerAccount = privateKeyToAccount(normalizePk(env.DEPLOYER_PRIVATE_KEY, "DEPLOYER_PRIVATE_KEY"));
  const deskAccount = privateKeyToAccount(normalizePk(env.DESK_PRIVATE_KEY, "DESK_PRIVATE_KEY"));
  const strangerAccount = privateKeyToAccount(generatePrivateKey());

  const publicClient = createPublicClient({ chain: viemBscTestnet, transport: http(RPC_URL) });
  const buyerWallet = createWalletClient({ account: buyerAccount, chain: viemBscTestnet, transport: http(RPC_URL) });
  const deskWallet = createWalletClient({ account: deskAccount, chain: viemBscTestnet, transport: http(RPC_URL) });
  const strangerWallet = createWalletClient({ account: strangerAccount, chain: viemBscTestnet, transport: http(RPC_URL) });
  const chainConfig = { ...zamaBscTestnet, network: RPC_URL };

  let buyerSdk;
  let strangerSdk;
  let originalOraclePrice6 = null;
  let oracleModified = false;

  try {
    // 0. Read live oracle price
    const [oraclePrice6] = await publicClient.readContract({
      address: ORACLE_ADDRESS,
      abi: oracleAbi,
      functionName: "getPrice",
      args: [CONFIDENTIAL_NVDAB],
    });
    originalOraclePrice6 = oraclePrice6;

    // 1. Fund V2 Vault with real wrapped cNVDAB from separate Desk wallet
    const deskTxs = {};
    const ready = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: vaultAbi,
      functionName: "deskInventoryReady",
    });

    if (!ready) {
      const m = await sendAndWait(
        publicClient,
        deskWallet,
        { address: MOCK_NVDAB, abi: erc20Abi, functionName: "mint", args: [deskAccount.address, DESK_STOCK_SEED] },
        "Desk mint mNVDAB",
      );
      deskTxs.mintTx = m.hash;

      const a = await sendAndWait(
        publicClient,
        deskWallet,
        {
          address: MOCK_NVDAB,
          abi: erc20Abi,
          functionName: "approve",
          args: [CONFIDENTIAL_NVDAB, DESK_STOCK_SEED],
        },
        "Desk approve cNVDAB",
      );
      deskTxs.approveTx = a.hash;

      const w = await sendAndWait(
        publicClient,
        deskWallet,
        {
          address: CONFIDENTIAL_NVDAB,
          abi: cStockAbi,
          functionName: "wrap",
          args: [VAULT_ADDRESS, DESK_STOCK_SEED],
        },
        "Desk wrap cNVDAB directly into V2 vault",
      );
      deskTxs.wrapIntoVaultTx = w.hash;
    }

    // 2. Approve V2 vault on buyer's cUSDCMock
    const buyerOpOk = await publicClient.readContract({
      address: CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: "isOperator",
      args: [buyerAccount.address, VAULT_ADDRESS],
    });
    let buyerSetOperatorTx = null;
    if (!buyerOpOk) {
      const op = await sendAndWait(
        publicClient,
        buyerWallet,
        {
          address: CUSDC_MOCK,
          abi: cUsdcAbi,
          functionName: "setOperator",
          args: [VAULT_ADDRESS, FOREVER_UINT48],
        },
        "Buyer setOperator on cUSDCMock",
      );
      buyerSetOperatorTx = op.hash;
    }

    // 3. Initialize buyer Zama SDK and grant permit once
    buyerSdk = new ZamaSDK(
      createConfig({
        chains: [chainConfig],
        publicClient,
        walletClient: buyerWallet,
        relayers: { [chainConfig.id]: node() },
      }),
    );

    await buyerSdk.permits.grantPermit([VAULT_ADDRESS, CONFIDENTIAL_NVDAB, CUSDC_MOCK]);
    await sleep(10_000);

    // 4. Read dynamic starting buyer balances (and top up cUSDCMock if below $40K)
    const startUsdcH = await publicClient.readContract({
      address: CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: "confidentialBalanceOf",
      args: [buyerAccount.address],
    });
    const startStockH = await publicClient.readContract({
      address: CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: "confidentialBalanceOf",
      args: [buyerAccount.address],
    });

    const startInputs = [];
    if (startUsdcH !== ZERO_HANDLE) startInputs.push({ encryptedValue: startUsdcH, contractAddress: CUSDC_MOCK });
    if (startStockH !== ZERO_HANDLE) startInputs.push({ encryptedValue: startStockH, contractAddress: CONFIDENTIAL_NVDAB });
    const startCleared = startInputs.length > 0 ? await waitForDecrypt("Starting balance decrypt", () => buyerSdk.decryption.decryptValues(startInputs)) : {};

    let startBuyerCUsdc = startUsdcH !== ZERO_HANDLE ? BigInt(startCleared[startUsdcH] ?? 0) : 0n;
    const startBuyerCNvdab = startStockH !== ZERO_HANDLE ? BigInt(startCleared[startStockH] ?? 0) : 0n;

    if (startBuyerCUsdc < MIN_BUYER_CUSDC) {
      await sendAndWait(publicClient, buyerWallet, { address: USDC_MOCK, abi: erc20Abi, functionName: "mint", args: [buyerAccount.address, TOPUP_BUYER_USDC] }, "Buyer mint USDCMock");
      await sendAndWait(publicClient, buyerWallet, { address: USDC_MOCK, abi: erc20Abi, functionName: "approve", args: [CUSDC_MOCK, TOPUP_BUYER_USDC] }, "Buyer approve USDCMock");
      await sendAndWait(publicClient, buyerWallet, { address: CUSDC_MOCK, abi: cUsdcAbi, functionName: "wrap", args: [buyerAccount.address, TOPUP_BUYER_USDC] }, "Buyer wrap USDCMock");
      startBuyerCUsdc += TOPUP_BUYER_USDC;
    }

    // 5. PLAN #1 — 3-step budget-cap proof ($25K budget, $15K cap, 2.00% drift)
    const encProgram1 = await buyerSdk.encrypt({
      values: [
        { value: TARGET_BUDGET, type: "euint64" },
        { value: PER_CLIP_CAP, type: "euint64" },
        { value: MAX_DEV_BPS, type: "euint64" },
      ],
      contractAddress: VAULT_ADDRESS,
      userAddress: buyerAccount.address,
    });

    const createRes1 = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "createProgram",
        args: [encProgram1.encryptedValues[0], encProgram1.encryptedValues[1], encProgram1.encryptedValues[2], encProgram1.inputProof],
        gas: 3_500_000n,
      },
      "createProgram #1",
    );

    const created1 = parseEventLogs({ abi: vaultAbi, eventName: "ProgramCreated", logs: createRes1.receipt.logs });
    const programId1 = created1[0].args.programId;

    const clips = [];
    for (let i = 1; i <= 3; i++) {
      const encClip = await buyerSdk.encrypt({
        values: [{ value: CLIP_10K, type: "euint64" }],
        contractAddress: VAULT_ADDRESS,
        userAddress: buyerAccount.address,
      });
      const res = await sendAndWait(
        publicClient,
        buyerWallet,
        {
          address: VAULT_ADDRESS,
          abi: vaultAbi,
          functionName: "executeClip",
          args: [programId1, encClip.encryptedValues[0], encClip.inputProof],
          gas: 5_000_000n,
        },
        `Plan #1 executeClip #${i}`,
      );
      const clipEvents = parseEventLogs({ abi: vaultAbi, eventName: "ClipProcessed", logs: res.receipt.logs });
      clips.push({
        clip: i,
        emittedClipSeq: clipEvents[0]?.args?.clipSeq?.toString() ?? String(i),
        expectedOutcome: i <= 2 ? "fill" : "silent_zero_fill",
        txHash: res.hash,
        gasUsed: res.receipt.gasUsed.toString(),
        logCount: res.receipt.logs.length,
        blockNumber: res.receipt.blockNumber.toString(),
      });
    }

    // 6. PLAN #2 — Live price-rise guard proof (+3% > 2.00% cap => silent $0 skip)
    const encProgram2 = await buyerSdk.encrypt({
      values: [
        { value: TARGET_BUDGET, type: "euint64" },
        { value: PER_CLIP_CAP, type: "euint64" },
        { value: MAX_DEV_BPS, type: "euint64" },
      ],
      contractAddress: VAULT_ADDRESS,
      userAddress: buyerAccount.address,
    });

    const createRes2 = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "createProgram",
        args: [encProgram2.encryptedValues[0], encProgram2.encryptedValues[1], encProgram2.encryptedValues[2], encProgram2.inputProof],
        gas: 3_500_000n,
      },
      "createProgram #2 (price-drift proof)",
    );
    const created2 = parseEventLogs({ abi: vaultAbi, eventName: "ProgramCreated", logs: createRes2.receipt.logs });
    const programId2 = created2[0].args.programId;

    const bumpedPrice6 = (oraclePrice6 * 103n) / 100n;
    const symbolBytes32 = stringToHex("NVDAb", { size: 32 });
    const bumpTx = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: ORACLE_ADDRESS,
        abi: oracleAbi,
        functionName: "setPrice",
        args: [CONFIDENTIAL_NVDAB, symbolBytes32, bumpedPrice6],
      },
      "Bump oracle +3% for Plan #2 test",
    );
    oracleModified = true;

    const encDriftClip = await buyerSdk.encrypt({
      values: [{ value: CLIP_10K, type: "euint64" }],
      contractAddress: VAULT_ADDRESS,
      userAddress: buyerAccount.address,
    });
    const driftRes = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "executeClip",
        args: [programId2, encDriftClip.encryptedValues[0], encDriftClip.inputProof],
        gas: 5_000_000n,
      },
      "Plan #2 executeClip (+3% drift silent skip)",
    );

    // Restore live oracle price immediately
    const restoreTx = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: ORACLE_ADDRESS,
        abi: oracleAbi,
        functionName: "setPrice",
        args: [CONFIDENTIAL_NVDAB, symbolBytes32, oraclePrice6],
      },
      "Restore live NVDA oracle price",
    );
    oracleModified = false;

    await sleep(6_000);

    // 7. Decrypt Plan #1, Plan #2, and ending balances
    const [handles1, handles2, endUsdcH, endStockH] = await Promise.all([
      publicClient.readContract({ address: VAULT_ADDRESS, abi: vaultAbi, functionName: "getProgramHandles", args: [programId1] }),
      publicClient.readContract({ address: VAULT_ADDRESS, abi: vaultAbi, functionName: "getProgramHandles", args: [programId2] }),
      publicClient.readContract({ address: CUSDC_MOCK, abi: cUsdcAbi, functionName: "confidentialBalanceOf", args: [buyerAccount.address] }),
      publicClient.readContract({ address: CONFIDENTIAL_NVDAB, abi: cStockAbi, functionName: "confidentialBalanceOf", args: [buyerAccount.address] }),
    ]);

    const cleared = await waitForDecrypt("Post-proof decrypt", () =>
      buyerSdk.decryption.decryptValues([
        { encryptedValue: handles1[0], contractAddress: VAULT_ADDRESS }, // p1 targetBudget
        { encryptedValue: handles1[3], contractAddress: VAULT_ADDRESS }, // p1 reportedSpend
        { encryptedValue: handles1[4], contractAddress: VAULT_ADDRESS }, // p1 lastClipUsdc
        { encryptedValue: handles1[5], contractAddress: VAULT_ADDRESS }, // p1 lastClipShares
        { encryptedValue: handles1[6], contractAddress: VAULT_ADDRESS }, // p1 lastClipFilled
        { encryptedValue: handles2[3], contractAddress: VAULT_ADDRESS }, // p2 reportedSpend
        { encryptedValue: handles2[4], contractAddress: VAULT_ADDRESS }, // p2 lastClipUsdc
        { encryptedValue: handles2[5], contractAddress: VAULT_ADDRESS }, // p2 lastClipShares
        { encryptedValue: handles2[6], contractAddress: VAULT_ADDRESS }, // p2 lastClipFilled
        { encryptedValue: endUsdcH, contractAddress: CUSDC_MOCK },
        { encryptedValue: endStockH, contractAddress: CONFIDENTIAL_NVDAB },
      ]),
    );

    const expectedSharesPerClip = (CLIP_10K * 1_000_000n) / oraclePrice6;
    const spent1 = BigInt(cleared[handles1[3]]);
    const spent2 = BigInt(cleared[handles2[3]]);
    const endUsdc = BigInt(cleared[endUsdcH]);
    const endStock = BigInt(cleared[endStockH]);

    if (spent1 !== 2n * CLIP_10K) throw new Error(`Plan #1 spent mismatch: ${spent1}`);
    if (BigInt(cleared[handles1[4]]) !== 0n || BigInt(cleared[handles1[5]]) !== 0n) throw new Error("Plan #1 Clip 3 did not zero-fill");
    if (cleared[handles1[6]] !== false && cleared[handles1[6]] !== 0n) throw new Error("Plan #1 Clip 3 filled flag should be false");
    if (spent2 !== 0n || BigInt(cleared[handles2[4]]) !== 0n || BigInt(cleared[handles2[5]]) !== 0n) throw new Error("Plan #2 +3% drift clip did not zero-fill");
    if (cleared[handles2[6]] !== false && cleared[handles2[6]] !== 0n) throw new Error("Plan #2 filled flag should be false");
    if (startBuyerCUsdc - endUsdc !== 2n * CLIP_10K) throw new Error(`Buyer cUSDCMock delta mismatch: ${startBuyerCUsdc - endUsdc}`);
    if (endStock - startBuyerCNvdab !== 2n * expectedSharesPerClip) throw new Error(`Buyer cNVDAB delta mismatch: ${endStock - startBuyerCNvdab}`);

    // 8. Stranger refusal on Plan #1
    strangerSdk = new ZamaSDK(
      createConfig({
        chains: [chainConfig],
        publicClient,
        walletClient: strangerWallet,
        relayers: { [chainConfig.id]: node() },
      }),
    );
    await strangerSdk.permits.grantPermit([VAULT_ADDRESS]);
    await sleep(10_000);

    let strangerRefusal = null;
    try {
      await strangerSdk.decryption.decryptValues([
        { encryptedValue: handles1[3], contractAddress: VAULT_ADDRESS },
      ]);
      throw new Error("SECURITY FAILURE: stranger decrypted reportedSpend!");
    } catch (err) {
      const msg = String(err?.message ?? err);
      if (msg.includes("SECURITY FAILURE")) throw err;
      strangerRefusal = {
        address: strangerAccount.address,
        blocked: true,
        errorName: err?.name ?? "Error",
        errorCode: err?.code ?? null,
      };
    }

    const [buyerTbnb, deskTbnb] = await Promise.all([
      publicClient.getBalance({ address: buyerAccount.address }),
      publicClient.getBalance({ address: deskAccount.address }),
    ]);

    console.log(
      JSON.stringify(
        {
          ok: true,
          verifiedAt: new Date().toISOString(),
          vaultAddress: VAULT_ADDRESS,
          oracleAddress: ORACLE_ADDRESS,
          oraclePrice6: oraclePrice6.toString(),
          oraclePriceFormatted: formatUnits(oraclePrice6, 6),
          programId1: programId1.toString(),
          createProgram1Tx: createRes1.hash,
          createProgram1GasUsed: createRes1.receipt.gasUsed.toString(),
          clips,
          programId2: programId2.toString(),
          createProgram2Tx: createRes2.hash,
          priceDriftProof: {
            anchorPriceFormatted: formatUnits(oraclePrice6, 6),
            bumpedPriceFormatted: formatUnits(bumpedPrice6, 6),
            bumpPct: "+3.00%",
            hiddenMaxDriftPct: "2.00%",
            oracleBumpTx: bumpTx.hash,
            oracleRestoreTx: restoreTx.hash,
            clipTxHash: driftRes.hash,
            gasUsed: driftRes.receipt.gasUsed.toString(),
            logCount: driftRes.receipt.logs.length,
            blockNumber: driftRes.receipt.blockNumber.toString(),
            reportedSpendFormatted: formatUnits(spent2, 6),
            lastClipFilled: Boolean(cleared[handles2[6]]),
          },
          decrypted: {
            targetBudgetFormatted: formatUnits(BigInt(cleared[handles1[0]]), 6),
            reportedSpendFormatted: formatUnits(spent1, 6),
            lastClipUsdcFormatted: formatUnits(BigInt(cleared[handles1[4]]), 6),
            lastClipSharesFormatted: formatUnits(BigInt(cleared[handles1[5]]), 6),
            lastClipFilled: Boolean(cleared[handles1[6]]),
            buyerCUsdcStartFormatted: formatUnits(startBuyerCUsdc, 6),
            buyerCUsdcEndFormatted: formatUnits(endUsdc, 6),
            buyerCNvdabStartFormatted: formatUnits(startBuyerCNvdab, 6),
            buyerCNvdabEndFormatted: formatUnits(endStock, 6),
          },
          deskSetupTxs: deskTxs,
          buyerSetOperatorTx,
          strangerRefusal,
          buyerRemainingTbnb: formatEther(buyerTbnb),
          deskRemainingTbnb: formatEther(deskTbnb),
        },
        null,
        2,
      ),
    );
  } finally {
    if (oracleModified && originalOraclePrice6 !== null) {
      try {
        await sendAndWait(
          publicClient,
          buyerWallet,
          {
            address: ORACLE_ADDRESS,
            abi: oracleAbi,
            functionName: "setPrice",
            args: [CONFIDENTIAL_NVDAB, stringToHex("NVDAb", { size: 32 }), originalOraclePrice6],
          },
          "Emergency restore live NVDA oracle price",
        );
      } catch (e) {
        console.error("Failed to restore oracle price in finally:", e);
      }
    }
    buyerSdk?.terminate();
    strangerSdk?.terminate();
  }
}

main().catch((err) => {
  console.error("PHASE2_V2_LIVE_FAILED:", err?.message ?? String(err));
  if (err?.code) console.error("ERROR_CODE:", err.code);
  process.exit(1);
});
