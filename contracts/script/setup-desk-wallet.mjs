import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, formatEther, http, parseEther, parseGwei } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "..", ".env");

const RPC_URL = "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const MIN_DESK_BALANCE = parseEther("0.02");
const FUND_AMOUNT = parseEther("0.03");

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
  const prefixed = pk.startsWith("0x") ? pk : `0x${pk}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    throw new Error("Invalid 32-byte private key format in contracts/.env");
  }
  return prefixed;
}

async function main() {
  let raw = fs.readFileSync(envPath, "utf8");
  const env = parseEnv(raw);
  if (!env.DEPLOYER_PRIVATE_KEY) {
    throw new Error("DEPLOYER_PRIVATE_KEY missing from contracts/.env");
  }

  let created = false;
  let deskKey = env.DESK_PRIVATE_KEY;
  let deskAddress = env.DESK_ADDRESS;

  if (!deskKey) {
    deskKey = generatePrivateKey();
    const deskAccount = privateKeyToAccount(deskKey);
    deskAddress = deskAccount.address;
    const suffix = raw.endsWith("\n") ? "" : "\n";
    raw += `${suffix}DESK_PRIVATE_KEY=${deskKey}\nDESK_ADDRESS=${deskAddress}\n`;
    fs.writeFileSync(envPath, raw, "utf8");
    created = true;
  } else if (!deskAddress) {
    const deskAccount = privateKeyToAccount(normalizePk(deskKey));
    deskAddress = deskAccount.address;
    const suffix = raw.endsWith("\n") ? "" : "\n";
    raw += `${suffix}DESK_ADDRESS=${deskAddress}\n`;
    fs.writeFileSync(envPath, raw, "utf8");
  }

  const deployerAccount = privateKeyToAccount(normalizePk(env.DEPLOYER_PRIVATE_KEY));
  const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });
  const walletClient = createWalletClient({
    account: deployerAccount,
    chain: bscTestnet,
    transport: http(RPC_URL),
  });

  let deskBal = await publicClient.getBalance({ address: deskAddress });
  let fundTx = null;

  if (deskBal < MIN_DESK_BALANCE) {
    fundTx = await walletClient.sendTransaction({
      to: deskAddress,
      value: FUND_AMOUNT,
      gasPrice: parseGwei("1"),
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash: fundTx });
    if (receipt.status !== "success") {
      throw new Error(`Desk funding tx reverted: ${fundTx}`);
    }
    deskBal = await publicClient.getBalance({ address: deskAddress });
  }

  const deployerBal = await publicClient.getBalance({ address: deployerAccount.address });
  console.log(
    JSON.stringify(
      {
        ok: true,
        created,
        deployerAddress: deployerAccount.address,
        deployerTbnb: formatEther(deployerBal),
        deskAddress,
        deskTbnb: formatEther(deskBal),
        fundTx,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("DESK_SETUP_FAILED:", err?.message ?? String(err));
  process.exit(1);
});
