import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  formatUnits,
  http,
  parseAbi,
  parseGwei,
  stringToHex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "..", ".env");

const RPC_URL = process.env.BSC_TESTNET_RPC || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const ORACLE_ADDRESS = "0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44";
const CONFIDENTIAL_NVDAB = "0x5bFe4098da470978D7558Bf80c61DA51CA49B73D";
const TARGET_MAX_STALENESS = 30n * 24n * 60n * 60n; // 30 days (2,592,000s)
const LEGACY_GAS_PRICE = parseGwei("1");

const oracleAbi = parseAbi([
  "function owner() view returns (address)",
  "function updater() view returns (address)",
  "function maxStaleness() view returns (uint64)",
  "function setMaxStaleness(uint64 newMaxStaleness)",
  "function setPrice(address token, bytes32 symbol, uint64 price6)",
  "function getPrice(address token) view returns (uint64 price6, uint64 updatedAt)",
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

function normalizePk(pk) {
  if (!pk) return null;
  const prefixed = pk.startsWith("0x") ? pk : `0x${pk}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    throw new Error("Invalid 32-byte private key format");
  }
  return prefixed;
}

function loadUpdaterKey() {
  if (process.env.ORACLE_UPDATER_PRIVATE_KEY) {
    return normalizePk(process.env.ORACLE_UPDATER_PRIVATE_KEY);
  }
  if (process.env.DEPLOYER_PRIVATE_KEY) {
    return normalizePk(process.env.DEPLOYER_PRIVATE_KEY);
  }
  if (fs.existsSync(envPath)) {
    const env = parseEnv(fs.readFileSync(envPath, "utf8"));
    return normalizePk(env.ORACLE_UPDATER_PRIVATE_KEY || env.DEPLOYER_PRIVATE_KEY);
  }
  return null;
}

async function fetchLiveNvdaPrice() {
  // Primary: Yahoo Finance live chart API
  try {
    const res = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/NVDA?range=1d&interval=5m",
      {
        headers: { "user-agent": "Mozilla/5.0 (compatible; StockLedgerOracleSync/1.0)" },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (res.ok) {
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      if (Number.isFinite(price) && price > 10 && price < 10_000) {
        return { price, source: "yahoo-finance" };
      }
    }
  } catch {
    // Fall through to StockLedger API
  }

  // Fallback: live StockLedger public overview API
  const res = await fetch("https://stockledger-tracker.vercel.app/api/overview", {
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(`StockLedger API returned ${res.status}`);
  }
  const data = await res.json();
  const nvda = (data?.tokens || []).find(
    (t) =>
      String(t?.chainId) === "bnb" &&
      String(t?.symbol || "").toUpperCase().includes("NVDA") &&
      Number(t?.priceUsd) > 10 &&
      Number(t?.priceUsd) < 10_000,
  );
  const price = Number(nvda?.tradFiPriceUsd || nvda?.priceUsd);
  if (!Number.isFinite(price) || price <= 10 || price >= 10_000) {
    throw new Error("Could not find a valid NVDA reference price from fallback API");
  }
  return { price, source: "stockledger-api" };
}

async function main() {
  const pk = loadUpdaterKey();
  if (!pk) {
    throw new Error("No ORACLE_UPDATER_PRIVATE_KEY or DEPLOYER_PRIVATE_KEY found");
  }

  const overrideArg = process.argv[2];
  let live;
  if (overrideArg && Number.isFinite(Number(overrideArg)) && Number(overrideArg) > 0) {
    live = { price: Number(overrideArg), source: "cli-override" };
  } else {
    live = await fetchLiveNvdaPrice();
  }

  const price6 = BigInt(Math.round(live.price * 1_000_000));
  const account = privateKeyToAccount(pk);
  const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });
  const walletClient = createWalletClient({
    account,
    chain: bscTestnet,
    transport: http(RPC_URL),
  });

  const [owner, currentMaxStaleness] = await Promise.all([
    publicClient.readContract({
      address: ORACLE_ADDRESS,
      abi: oracleAbi,
      functionName: "owner",
    }),
    publicClient.readContract({
      address: ORACLE_ADDRESS,
      abi: oracleAbi,
      functionName: "maxStaleness",
    }),
  ]);

  let stalenessTx = null;
  if (
    currentMaxStaleness < TARGET_MAX_STALENESS &&
    owner.toLowerCase() === account.address.toLowerCase()
  ) {
    stalenessTx = await walletClient.writeContract({
      address: ORACLE_ADDRESS,
      abi: oracleAbi,
      functionName: "setMaxStaleness",
      args: [TARGET_MAX_STALENESS],
      gasPrice: LEGACY_GAS_PRICE,
    });
    const stReceipt = await publicClient.waitForTransactionReceipt({ hash: stalenessTx });
    if (stReceipt.status !== "success") {
      throw new Error(`setMaxStaleness reverted: ${stalenessTx}`);
    }
  }

  const symbolBytes32 = stringToHex("NVDAb", { size: 32 });
  const priceTx = await walletClient.writeContract({
    address: ORACLE_ADDRESS,
    abi: oracleAbi,
    functionName: "setPrice",
    args: [CONFIDENTIAL_NVDAB, symbolBytes32, price6],
    gasPrice: LEGACY_GAS_PRICE,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: priceTx });
  if (receipt.status !== "success") {
    throw new Error(`setPrice reverted: ${priceTx}`);
  }

  const [verifiedPrice6, verifiedUpdatedAt] = await publicClient.readContract({
    address: ORACLE_ADDRESS,
    abi: oracleAbi,
    functionName: "getPrice",
    args: [CONFIDENTIAL_NVDAB],
  });
  const finalMaxStaleness = await publicClient.readContract({
    address: ORACLE_ADDRESS,
    abi: oracleAbi,
    functionName: "maxStaleness",
  });

  const expiresAtSec = Number(verifiedUpdatedAt) + Number(finalMaxStaleness);
  console.log(
    JSON.stringify(
      {
        ok: true,
        source: live.source,
        updater: account.address,
        oracleAddress: ORACLE_ADDRESS,
        tokenAddress: CONFIDENTIAL_NVDAB,
        priceUsd: formatUnits(verifiedPrice6, 6),
        price6: verifiedPrice6.toString(),
        updatedAt: Number(verifiedUpdatedAt),
        updatedAtIso: new Date(Number(verifiedUpdatedAt) * 1000).toISOString(),
        maxStalenessSec: Number(finalMaxStaleness),
        expiresAtIso: new Date(expiresAtSec * 1000).toISOString(),
        stalenessTx,
        priceTx,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("ORACLE_SYNC_FAILED:", err?.message ?? String(err));
  process.exit(1);
});
