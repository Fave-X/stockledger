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

const RPC_URL = "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const MOCK_NVDAB = "0x076548BdcB7036D192F9BD54b70A80e362B1Cd03";
const CONFIDENTIAL_NVDAB = "0x5bFe4098da470978D7558Bf80c61DA51CA49B73D";
const CUSDC_MOCK = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const ORACLE_ADDRESS = "0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44";
const VAULT_ADDRESS = "0x97550E8418E12460FD6d6d518735eD5Fae207440";

const LEGACY_GAS_PRICE = parseGwei("1");
const FOREVER_UINT48 = 281474976710655; // type(uint48).max
const UNLIMITED_LIMIT = "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff";
const DESK_STOCK_SEED = 50_000_000_000n; // 50,000 cNVDAB
const TARGET_BUDGET = 25_000_000_000n; // $25,000 hidden target
const PER_CLIP_CAP = 15_000_000_000n; // $15,000 hidden clip cap
const MAX_DEV_BPS = 200n; // 2.00%
const CLIP_10K = 10_000_000_000n; // $10,000 clip
const PRICE_NVDA_6 = 141_380_000n; // $141.38
const INITIAL_BUYER_CNVDAB = 1_000_000_000n; // from Phase 1
const INITIAL_BUYER_CUSDC = 100_000_000_000n; // from Phase 1

const erc20Abi = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

const cStockAbi = parseAbi([
  "function wrap(address to, uint256 amount) returns (bytes32)",
  "function isOperator(address holder, address spender) view returns (bool, bytes32)",
  "function setOperator(address operator, uint48 until, bytes32 limit, bytes inputProof)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
]);

const cUsdcAbi = parseAbi([
  "function isOperator(address holder, address spender) view returns (bool)",
  "function setOperator(address operator, uint48 until)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
]);

const oracleAbi = parseAbi([
  "function getPrice(address token) view returns (uint64 price6, uint64 updatedAt)",
]);

const vaultAbi = parseAbi([
  "event ProgramCreated(uint256 indexed programId, address indexed owner, uint64 anchorPrice6)",
  "event ClipProcessed(uint256 indexed programId, address indexed owner, uint64 indexed clipSeq, uint64 oraclePrice6)",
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

async function waitForDecrypt(label, fn, attempts = 5, delayMs = 3000) {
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
  const env = parseEnv(fs.readFileSync(envPath, "utf8"));
  const buyerAccount = privateKeyToAccount(normalizePk(env.DEPLOYER_PRIVATE_KEY, "DEPLOYER_PRIVATE_KEY"));
  const deskAccount = privateKeyToAccount(normalizePk(env.DESK_PRIVATE_KEY, "DESK_PRIVATE_KEY"));
  const strangerAccount = privateKeyToAccount(generatePrivateKey());

  const publicClient = createPublicClient({
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });
  const buyerWallet = createWalletClient({
    account: buyerAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });
  const deskWallet = createWalletClient({
    account: deskAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });
  const strangerWallet = createWalletClient({
    account: strangerAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });

  const chainConfig = { ...zamaBscTestnet, network: RPC_URL };

  let buyerSdk;
  let strangerSdk;

  try {
    // 0. Sanity-read oracle price
    const [oraclePrice6] = await publicClient.readContract({
      address: ORACLE_ADDRESS,
      abi: oracleAbi,
      functionName: "getPrice",
      args: [CONFIDENTIAL_NVDAB],
    });
    if (oraclePrice6 !== PRICE_NVDA_6) {
      console.warn(`Note: oracle price is ${oraclePrice6}, expected ${PRICE_NVDA_6}`);
    }

    // 1. Setup Desk wallet (separate seller holding real wrapped cNVDAB)
    const [deskOpOk] = await publicClient.readContract({
      address: CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: "isOperator",
      args: [deskAccount.address, VAULT_ADDRESS],
    });

    const deskTxs = {};
    const deskExistingHandle = await publicClient.readContract({
      address: CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: "confidentialBalanceOf",
      args: [deskAccount.address],
    });
    const ZERO_HANDLE = "0x0000000000000000000000000000000000000000000000000000000000000000";

    if (deskExistingHandle === ZERO_HANDLE) {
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
          args: [deskAccount.address, DESK_STOCK_SEED],
        },
        "Desk wrap cNVDAB",
      );
      deskTxs.wrapTx = w.hash;
    }

    if (!deskOpOk) {
      const op = await sendAndWait(
        publicClient,
        deskWallet,
        {
          address: CONFIDENTIAL_NVDAB,
          abi: cStockAbi,
          functionName: "setOperator",
          args: [VAULT_ADDRESS, FOREVER_UINT48, UNLIMITED_LIMIT, "0x"],
        },
        "Desk setOperator on cNVDAB",
      );
      deskTxs.setOperatorTx = op.hash;
    }

    // 2. Setup Buyer operator approval on cUSDCMock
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

    // 3. Initialize Zama SDKs (Buyer + Stranger)
    buyerSdk = new ZamaSDK(
      createConfig({
        chains: [chainConfig],
        publicClient,
        walletClient: buyerWallet,
        relayers: { [chainConfig.id]: node() },
      }),
    );

    // 4. Encrypt & create accumulation program ($25K target, $15K cap, 2.00% max drift)
    const encProgram = await buyerSdk.encrypt({
      values: [
        { value: TARGET_BUDGET, type: "euint64" },
        { value: PER_CLIP_CAP, type: "euint64" },
        { value: MAX_DEV_BPS, type: "euint64" },
      ],
      contractAddress: VAULT_ADDRESS,
      userAddress: buyerAccount.address,
    });

    const createRes = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "createProgram",
        args: [
          encProgram.encryptedValues[0],
          encProgram.encryptedValues[1],
          encProgram.encryptedValues[2],
          encProgram.inputProof,
        ],
      },
      "createProgram",
    );

    const createdLogs = parseEventLogs({
      abi: vaultAbi,
      eventName: "ProgramCreated",
      logs: createRes.receipt.logs,
    });
    if (createdLogs.length === 0) {
      throw new Error("ProgramCreated event not found in receipt");
    }
    const programId = createdLogs[0].args.programId;

    // 5. Execute 3 separate live transactions: Clip 1 (fill), Clip 2 (fill), Clip 3 (silent zero-fill)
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
          args: [programId, encClip.encryptedValues[0], encClip.inputProof],
          gas: 5_000_000n,
        },
        `executeClip #${i}`,
      );

      clips.push({
        clip: i,
        expectedOutcome: i <= 2 ? "fill" : "silent_zero_fill",
        txHash: res.hash,
        gasUsed: res.receipt.gasUsed.toString(),
        logCount: res.receipt.logs.length,
        blockNumber: res.receipt.blockNumber.toString(),
      });
    }

    // 6. Wait briefly for coprocessor indexing, grant permit (+10s clock-skew wait), and live-decrypt
    await buyerSdk.permits.grantPermit([VAULT_ADDRESS, CONFIDENTIAL_NVDAB, CUSDC_MOCK]);
    await sleep(10_000);

    const handles = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: vaultAbi,
      functionName: "getProgramHandles",
      args: [programId],
    });
    const buyerCUsdcHandle = await publicClient.readContract({
      address: CUSDC_MOCK,
      abi: cUsdcAbi,
      functionName: "confidentialBalanceOf",
      args: [buyerAccount.address],
    });
    const buyerCNvdabHandle = await publicClient.readContract({
      address: CONFIDENTIAL_NVDAB,
      abi: cStockAbi,
      functionName: "confidentialBalanceOf",
      args: [buyerAccount.address],
    });

    const decrypted = await waitForDecrypt("Phase 2 live decrypt", () =>
      buyerSdk.decryption.decryptValues([
        { encryptedValue: handles[0], contractAddress: VAULT_ADDRESS }, // targetBudget
        { encryptedValue: handles[3], contractAddress: VAULT_ADDRESS }, // reportedSpend
        { encryptedValue: handles[4], contractAddress: VAULT_ADDRESS }, // lastClipUsdc
        { encryptedValue: handles[5], contractAddress: VAULT_ADDRESS }, // lastClipShares
        { encryptedValue: handles[6], contractAddress: VAULT_ADDRESS }, // lastClipFilled
        { encryptedValue: buyerCUsdcHandle, contractAddress: CUSDC_MOCK },
        { encryptedValue: buyerCNvdabHandle, contractAddress: CONFIDENTIAL_NVDAB },
      ]),
    );

    const expectedSharesPerClip = (CLIP_10K * 1_000_000n) / oraclePrice6;
    const expectedTotalShares = 2n * expectedSharesPerClip;

    const targetClear = decrypted[handles[0]];
    const spentClear = decrypted[handles[3]];
    const lastUsdcClear = decrypted[handles[4]];
    const lastSharesClear = decrypted[handles[5]];
    const lastFilledClear = decrypted[handles[6]];
    const buyerCUsdcClear = decrypted[buyerCUsdcHandle];
    const buyerCNvdabClear = decrypted[buyerCNvdabHandle];

    if (spentClear !== 2n * CLIP_10K) {
      throw new Error(`Expected reportedSpend=${2n * CLIP_10K}, got ${spentClear}`);
    }
    if (lastUsdcClear !== 0n || lastSharesClear !== 0n) {
      throw new Error(`Expected Clip 3 zero-fill, got usdc=${lastUsdcClear} shares=${lastSharesClear}`);
    }
    if (lastFilledClear !== false && lastFilledClear !== 0n) {
      throw new Error(`Expected Clip 3 filled=false, got ${String(lastFilledClear)}`);
    }
    if (buyerCUsdcClear !== INITIAL_BUYER_CUSDC - 2n * CLIP_10K) {
      throw new Error(
        `Expected buyer cUSDCMock=${INITIAL_BUYER_CUSDC - 2n * CLIP_10K}, got ${buyerCUsdcClear}`,
      );
    }
    if (buyerCNvdabClear !== INITIAL_BUYER_CNVDAB + expectedTotalShares) {
      throw new Error(
        `Expected buyer cNVDAB=${INITIAL_BUYER_CNVDAB + expectedTotalShares}, got ${buyerCNvdabClear}`,
      );
    }

    // 7. Live unauthorized stranger refusal on vault handle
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
        { encryptedValue: handles[3], contractAddress: VAULT_ADDRESS },
      ]);
      throw new Error("SECURITY FAILURE: stranger decrypted vault reportedSpend!");
    } catch (err) {
      const msg = String(err?.message ?? err);
      if (msg.includes("SECURITY FAILURE")) throw err;
      if (msg.includes("requestValidity") || msg.includes("validation_failed")) {
        throw new Error(`Stranger test hit request validation instead of ACL refusal: ${msg}`);
      }
      strangerRefusal = {
        address: strangerAccount.address,
        blocked: true,
        errorName: err?.name ?? "Error",
        errorCode: err?.code ?? null,
        errorMessage: msg.slice(0, 300),
      };
    }

    const [buyerTbnb, deskTbnb] = await Promise.all([
      publicClient.getBalance({ address: buyerAccount.address }),
      publicClient.getBalance({ address: deskAccount.address }),
    ]);

    const summary = {
      ok: true,
      verifiedAt: new Date().toISOString(),
      chainId: chainConfig.id,
      oracleAddress: ORACLE_ADDRESS,
      vaultAddress: VAULT_ADDRESS,
      programId: programId.toString(),
      oraclePrice6: oraclePrice6.toString(),
      buyerAddress: buyerAccount.address,
      buyerRemainingTbnb: formatEther(buyerTbnb),
      deskAddress: deskAccount.address,
      deskRemainingTbnb: formatEther(deskTbnb),
      deskSetupTxs: deskTxs,
      buyerSetOperatorTx,
      createProgramTx: createRes.hash,
      createProgramGasUsed: createRes.receipt.gasUsed.toString(),
      clips,
      decrypted: {
        targetBudgetBaseUnits: targetClear.toString(),
        reportedSpendBaseUnits: spentClear.toString(),
        reportedSpendFormatted: formatUnits(spentClear, 6),
        lastClipUsdcBaseUnits: lastUsdcClear.toString(),
        lastClipSharesBaseUnits: lastSharesClear.toString(),
        lastClipFilled: Boolean(lastFilledClear),
        buyerCUsdcBaseUnits: buyerCUsdcClear.toString(),
        buyerCUsdcFormatted: formatUnits(buyerCUsdcClear, 6),
        buyerCNvdabBaseUnits: buyerCNvdabClear.toString(),
        buyerCNvdabFormatted: formatUnits(buyerCNvdabClear, 6),
      },
      strangerRefusal,
    };

    console.log(JSON.stringify(summary, null, 2));
  } finally {
    buyerSdk?.terminate();
    strangerSdk?.terminate();
  }
}

main().catch((err) => {
  console.error("PHASE2_LIVE_FAILED:", err?.message ?? String(err));
  if (err?.code) console.error("ERROR_CODE:", err.code);
  if (err?.cause) console.error("CAUSE:", err.cause?.message ?? String(err.cause));
  if (err?.relayerApiError) console.error("RELAYER_API_ERROR:", JSON.stringify(err.relayerApiError));
  process.exit(1);
});
