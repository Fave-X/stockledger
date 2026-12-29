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

const RPC_URL = process.env.BSC_TESTNET_RPC || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const VAULT_ADDRESS = process.env.VAULT_ADDRESS || "0xdc3266b43A87381189142C2436494C0826d93179";
const PROGRAM_ID = BigInt(process.env.PROGRAM_ID || "1");
const LEGACY_GAS_PRICE = parseGwei("1");

const EXPECTED_TARGET = 25_000_000_000n;
const EXPECTED_PER_CLIP_CAP = 15_000_000_000n;
const EXPECTED_REPORTED_SPEND = 20_000_000_000n;

const vaultAbi = parseAbi([
  "function grantAuditor(uint256 programId, address auditor, uint64 expiresAt)",
  "function revokeAuditor(uint256 programId)",
  "function getProgramMeta(uint256 programId) view returns (address owner, address auditor, uint64 auditorExpiresAt, uint64 anchorPrice6, uint64 clipSeq, bool active)",
  "function getProgramHandles(uint256 programId) view returns (bytes32 targetBudget, bytes32 perClipCap, bytes32 maxDeviationBps, bytes32 reportedSpend, bytes32 lastClipUsdc, bytes32 lastClipShares, bytes32 lastClipFilled)",
]);

const HANDLE_LABELS = [
  "targetBudget",
  "perClipCap",
  "maxDeviationBps",
  "reportedSpend",
  "lastClipUsdc",
  "lastClipShares",
  "lastClipFilled",
];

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

async function assertRefused(label, sdk, handle) {
  try {
    await sdk.decryption.decryptValues([
      { encryptedValue: handle, contractAddress: VAULT_ADDRESS },
    ]);
    throw new Error(`SECURITY FAILURE: ${label} unexpectedly decrypted handle ${handle}`);
  } catch (err) {
    const msg = String(err?.message ?? err);
    if (msg.includes("SECURITY FAILURE")) throw err;
    if (msg.includes("requestValidity") || msg.includes("validation_failed")) {
      throw new Error(`${label} hit request validation instead of ACL refusal: ${msg}`);
    }
    return {
      check: label,
      allowed: false,
      blocked: true,
      handle,
      errorName: err?.name ?? "Error",
      errorCode: err?.code ?? null,
    };
  }
}

async function main() {
  const env = parseEnv(fs.readFileSync(envPath, "utf8"));
  const buyerAccount = privateKeyToAccount(normalizePk(env.DEPLOYER_PRIVATE_KEY, "DEPLOYER_PRIVATE_KEY"));
  const auditorAccount = privateKeyToAccount(generatePrivateKey());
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
  const auditorWallet = createWalletClient({
    account: auditorAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });
  const strangerWallet = createWalletClient({
    account: strangerAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });

  const chainConfig = { ...zamaBscTestnet, network: RPC_URL };

  const makeSdk = (walletClient) =>
    new ZamaSDK(
      createConfig({
        chains: [chainConfig],
        publicClient,
        walletClient,
        relayers: { [chainConfig.id]: node() },
      }),
    );

  let buyerSdk;
  let auditorSdk;
  let strangerSdk;
  let exitCode = 0;

  try {
    buyerSdk = makeSdk(buyerWallet);
    auditorSdk = makeSdk(auditorWallet);
    strangerSdk = makeSdk(strangerWallet);

    // Grant EIP-712 permits once for all 3 wallets and wait 10s for local clock skew
    await Promise.all([
      buyerSdk.permits.grantPermit([VAULT_ADDRESS]),
      auditorSdk.permits.grantPermit([VAULT_ADDRESS]),
      strangerSdk.permits.grantPermit([VAULT_ADDRESS]),
    ]);
    await sleep(10_000);

    const handlesPre = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: vaultAbi,
      functionName: "getProgramHandles",
      args: [PROGRAM_ID],
    });

    const permitted = [];
    const refused = [];

    // Round A: Pre-grant refusals (2 refusals)
    refused.push(await assertRefused("pre_grant_auditor_reportedSpend", auditorSdk, handlesPre[3]));
    refused.push(await assertRefused("pre_grant_stranger_reportedSpend", strangerSdk, handlesPre[3]));

    // Round B: Grant Auditor Pass for 1 hour
    const expiresAt = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const grantRes = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "grantAuditor",
        args: [PROGRAM_ID, auditorAccount.address, expiresAt],
        gas: 500_000n,
      },
      "grantAuditor",
    );
    await sleep(4_000);

    // Auditor decrypts 4 handles
    const auditorCleared = await waitForDecrypt("auditor_decrypt_granted", () =>
      auditorSdk.decryption.decryptValues([
        { encryptedValue: handlesPre[0], contractAddress: VAULT_ADDRESS }, // targetBudget
        { encryptedValue: handlesPre[1], contractAddress: VAULT_ADDRESS }, // perClipCap
        { encryptedValue: handlesPre[3], contractAddress: VAULT_ADDRESS }, // reportedSpend
        { encryptedValue: handlesPre[6], contractAddress: VAULT_ADDRESS }, // lastClipFilled
      ]),
    );

    const audTarget = auditorCleared[handlesPre[0]];
    const audClipCap = auditorCleared[handlesPre[1]];
    const audSpend = auditorCleared[handlesPre[3]];
    const audFilled = auditorCleared[handlesPre[6]];

    if (audTarget !== EXPECTED_TARGET) {
      throw new Error(`Auditor targetBudget mismatch: expected ${EXPECTED_TARGET}, got ${audTarget}`);
    }
    if (audClipCap !== EXPECTED_PER_CLIP_CAP) {
      throw new Error(`Auditor perClipCap mismatch: expected ${EXPECTED_PER_CLIP_CAP}, got ${audClipCap}`);
    }
    if (audSpend !== EXPECTED_REPORTED_SPEND) {
      throw new Error(`Auditor reportedSpend mismatch: expected ${EXPECTED_REPORTED_SPEND}, got ${audSpend}`);
    }
    if (audFilled !== false && audFilled !== 0n) {
      throw new Error(`Auditor lastClipFilled mismatch: expected false, got ${String(audFilled)}`);
    }

    permitted.push(
      { check: "granted_auditor_targetBudget", allowed: true, value: formatUnits(audTarget, 6) },
      { check: "granted_auditor_perClipCap", allowed: true, value: formatUnits(audClipCap, 6) },
      { check: "granted_auditor_reportedSpend", allowed: true, value: formatUnits(audSpend, 6) },
      { check: "granted_auditor_lastClipFilled", allowed: true, value: Boolean(audFilled) },
    );

    // Stranger still refused on 2 handles during active auditor grant
    refused.push(await assertRefused("active_grant_stranger_targetBudget", strangerSdk, handlesPre[0]));
    refused.push(await assertRefused("active_grant_stranger_reportedSpend", strangerSdk, handlesPre[3]));

    // Round C: Revoke Auditor Pass and rotate all 7 user-facing handles
    const revokeRes = await sendAndWait(
      publicClient,
      buyerWallet,
      {
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "revokeAuditor",
        args: [PROGRAM_ID],
        gas: 2_000_000n,
      },
      "revokeAuditor",
    );
    await sleep(4_000);

    const handlesPost = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: vaultAbi,
      functionName: "getProgramHandles",
      args: [PROGRAM_ID],
    });

    const handleRotation = HANDLE_LABELS.map((label, idx) => ({
      field: label,
      before: handlesPre[idx],
      after: handlesPost[idx],
      rotated: handlesPre[idx] !== handlesPost[idx],
    }));

    const unrotated = handleRotation.filter((h) => !h.rotated);
    if (unrotated.length > 0) {
      throw new Error(`Handles failed to rotate: ${unrotated.map((u) => u.field).join(", ")}`);
    }

    // Buyer decrypts 2 rotated handles
    const buyerCleared = await waitForDecrypt("buyer_decrypt_rotated", () =>
      buyerSdk.decryption.decryptValues([
        { encryptedValue: handlesPost[0], contractAddress: VAULT_ADDRESS }, // rotated targetBudget
        { encryptedValue: handlesPost[3], contractAddress: VAULT_ADDRESS }, // rotated reportedSpend
      ]),
    );

    const buyTarget = buyerCleared[handlesPost[0]];
    const buySpend = buyerCleared[handlesPost[3]];
    if (buyTarget !== EXPECTED_TARGET || buySpend !== EXPECTED_REPORTED_SPEND) {
      throw new Error(`Buyer rotated values mismatch: target=${buyTarget} spend=${buySpend}`);
    }

    permitted.push(
      { check: "post_revoke_buyer_targetBudget", allowed: true, value: formatUnits(buyTarget, 6) },
      { check: "post_revoke_buyer_reportedSpend", allowed: true, value: formatUnits(buySpend, 6) },
    );

    // Revoked Auditor refused on 2 rotated handles
    refused.push(await assertRefused("post_revoke_auditor_targetBudget", auditorSdk, handlesPost[0]));
    refused.push(await assertRefused("post_revoke_auditor_reportedSpend", auditorSdk, handlesPost[3]));

    const [buyerTbnb, metaPost] = await Promise.all([
      publicClient.getBalance({ address: buyerAccount.address }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: "getProgramMeta",
        args: [PROGRAM_ID],
      }),
    ]);

    const summary = {
      ok: true,
      verifiedAt: new Date().toISOString(),
      chainId: chainConfig.id,
      vaultAddress: VAULT_ADDRESS,
      programId: PROGRAM_ID.toString(),
      wallets: {
        buyer: buyerAccount.address,
        auditor: auditorAccount.address,
        stranger: strangerAccount.address,
      },
      buyerRemainingTbnb: formatEther(buyerTbnb),
      grantAuditorTx: grantRes.hash,
      grantAuditorGasUsed: grantRes.receipt.gasUsed.toString(),
      grantAuditorBlockNumber: grantRes.receipt.blockNumber.toString(),
      grantAuditorExpiresAt: expiresAt.toString(),
      revokeAuditorTx: revokeRes.hash,
      revokeAuditorGasUsed: revokeRes.receipt.gasUsed.toString(),
      revokeAuditorBlockNumber: revokeRes.receipt.blockNumber.toString(),
      postRevokeAuditorAddress: metaPost[1],
      postRevokeAuditorExpiresAt: metaPost[2].toString(),
      rotatedHandleCount: handleRotation.length,
      handleRotation,
      permittedCount: permitted.length,
      permittedTotal: 6,
      refusedCount: refused.length,
      refusedTotal: 6,
      permitted,
      refused,
    };

    console.log(JSON.stringify(summary, null, 2));
  } catch (err) {
    exitCode = 1;
    console.error("PHASE4_3WALLET_FAILED:", err?.message ?? String(err));
    if (err?.code) console.error("ERROR_CODE:", err.code);
    if (err?.cause) console.error("CAUSE:", err.cause?.message ?? String(err.cause));
    if (err?.relayerApiError) console.error("RELAYER_API_ERROR:", JSON.stringify(err.relayerApiError));
  } finally {
    buyerSdk?.terminate();
    auditorSdk?.terminate();
    strangerSdk?.terminate();
    process.exit(exitCode);
  }
}

main();
