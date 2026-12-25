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

const RPC_URL = "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const MOCK_NVDAB = "0x076548BdcB7036D192F9BD54b70A80e362B1Cd03";
const CONFIDENTIAL_NVDAB = "0x5bFe4098da470978D7558Bf80c61DA51CA49B73D";
const USDC_MOCK = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const CUSDC_MOCK = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const EXPECTED_CNVDAB = 1_000_000_000n;
const WRAP_USDC_AMOUNT = 100_000_000_000n;
const LEGACY_GAS_PRICE = parseGwei("1");

const erc20Abi = parseAbi([
  "function decimals() view returns (uint8)",
  "function balanceOf(address owner) view returns (uint256)",
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

const wrapperAbi = parseAbi([
  "function decimals() view returns (uint8)",
  "function wrap(address to, uint256 amount)",
]);

function loadDeployerPrivateKey() {
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (key !== "DEPLOYER_PRIVATE_KEY") continue;
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!val.startsWith("0x")) val = `0x${val}`;
    if (!/^0x[0-9a-fA-F]{64}$/.test(val)) {
      throw new Error("DEPLOYER_PRIVATE_KEY in contracts/.env is not a valid 32-byte hex key");
    }
    return val;
  }
  throw new Error("DEPLOYER_PRIVATE_KEY not found in contracts/.env");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDecrypt(label, fn, attempts = 4, delayMs = 3000) {
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i < attempts) {
        await sleep(delayMs);
      }
    }
  }
  throw new Error(`${label} failed after ${attempts} attempts: ${lastError?.message ?? String(lastError)}`);
}

async function main() {
  const deployerKey = loadDeployerPrivateKey();
  const deployerAccount = privateKeyToAccount(deployerKey);
  const strangerAccount = privateKeyToAccount(generatePrivateKey());

  const publicClient = createPublicClient({
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });

  const deployerWalletClient = createWalletClient({
    account: deployerAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });

  const strangerWalletClient = createWalletClient({
    account: strangerAccount,
    chain: viemBscTestnet,
    transport: http(RPC_URL),
  });

  const chainConfig = {
    ...zamaBscTestnet,
    network: RPC_URL,
  };

  let deployerSdk;
  let strangerSdk;

  try {
    // Check 1: Decimals
    const [mockNvdabDecimals, cNvdabDecimals, usdcMockDecimals, cUsdcMockDecimals] = await Promise.all([
      publicClient.readContract({ address: MOCK_NVDAB, abi: erc20Abi, functionName: "decimals" }),
      publicClient.readContract({ address: CONFIDENTIAL_NVDAB, abi: wrapperAbi, functionName: "decimals" }),
      publicClient.readContract({ address: USDC_MOCK, abi: erc20Abi, functionName: "decimals" }),
      publicClient.readContract({ address: CUSDC_MOCK, abi: wrapperAbi, functionName: "decimals" }),
    ]);

    const decimals = {
      MockNVDAB: Number(mockNvdabDecimals),
      ConfidentialNVDAB: Number(cNvdabDecimals),
      USDCMock: Number(usdcMockDecimals),
      cUSDCMock: Number(cUsdcMockDecimals),
    };

    for (const [name, dec] of Object.entries(decimals)) {
      if (dec !== 6) {
        throw new Error(`Expected ${name} to have 6 decimals, got ${dec}`);
      }
    }

    // Check 2: Live EIP-712 user decryption of existing 1,000 cNVDAB
    deployerSdk = new ZamaSDK(
      createConfig({
        chains: [chainConfig],
        publicClient,
        walletClient: deployerWalletClient,
        relayers: { [chainConfig.id]: node() },
      }),
    );

    const cNvdabToken = deployerSdk.createWrappedToken(CONFIDENTIAL_NVDAB);
    const cNvdabHandle = await cNvdabToken.confidentialBalanceOf(deployerAccount.address);
    await deployerSdk.permits.grantPermit([CONFIDENTIAL_NVDAB, CUSDC_MOCK]);
    // Local PC clock can run a few seconds ahead of Zama's relayer clock,
    // which triggers a 400 validation_failed on requestValidity if sent immediately.
    await sleep(10_000);
    const cNvdabClear = await cNvdabToken.balanceOf(deployerAccount.address);

    if (cNvdabClear !== EXPECTED_CNVDAB) {
      throw new Error(`Expected cNVDAB balance ${EXPECTED_CNVDAB}, got ${cNvdabClear}`);
    }

    // Check 3: Live unauthorized stranger refusal
    strangerSdk = new ZamaSDK(
      createConfig({
        chains: [chainConfig],
        publicClient,
        walletClient: strangerWalletClient,
        relayers: { [chainConfig.id]: node() },
      }),
    );

    let strangerRefusal = null;
    try {
      await strangerSdk.permits.grantPermit([CONFIDENTIAL_NVDAB]);
      await sleep(10_000);
      await strangerSdk.decryption.decryptValues([
        { encryptedValue: cNvdabHandle, contractAddress: CONFIDENTIAL_NVDAB },
      ]);
      throw new Error("SECURITY FAILURE: stranger decrypted handle");
    } catch (err) {
      if (err?.message === "SECURITY FAILURE: stranger decrypted handle") {
        throw err;
      }
      const msg = String(err?.message ?? err);
      if (msg.includes("requestValidity") || msg.includes("validation_failed")) {
        throw new Error(`Stranger test hit request validation error instead of ACL refusal: ${msg}`);
      }
      strangerRefusal = {
        address: strangerAccount.address,
        blocked: true,
        errorName: err?.name ?? "Error",
        errorCode: err?.code ?? null,
        errorMessage: msg.slice(0, 300),
      };
    }

    // Check 4: Mint USDCMock -> approve -> wrap into cUSDCMock -> live decrypt
    const mintHash = await deployerWalletClient.writeContract({
      address: USDC_MOCK,
      abi: erc20Abi,
      functionName: "mint",
      args: [deployerAccount.address, WRAP_USDC_AMOUNT],
      gasPrice: LEGACY_GAS_PRICE,
    });
    const mintReceipt = await publicClient.waitForTransactionReceipt({ hash: mintHash });
    if (mintReceipt.status !== "success") {
      throw new Error(`USDCMock mint reverted: ${mintHash}`);
    }

    const approveHash = await deployerWalletClient.writeContract({
      address: USDC_MOCK,
      abi: erc20Abi,
      functionName: "approve",
      args: [CUSDC_MOCK, WRAP_USDC_AMOUNT],
      gasPrice: LEGACY_GAS_PRICE,
    });
    const approveReceipt = await publicClient.waitForTransactionReceipt({ hash: approveHash });
    if (approveReceipt.status !== "success") {
      throw new Error(`USDCMock approve reverted: ${approveHash}`);
    }

    const wrapHash = await deployerWalletClient.writeContract({
      address: CUSDC_MOCK,
      abi: wrapperAbi,
      functionName: "wrap",
      args: [deployerAccount.address, WRAP_USDC_AMOUNT],
      gasPrice: LEGACY_GAS_PRICE,
    });
    const wrapReceipt = await publicClient.waitForTransactionReceipt({ hash: wrapHash });
    if (wrapReceipt.status !== "success") {
      throw new Error(`cUSDCMock wrap reverted: ${wrapHash}`);
    }

    await sleep(3000);

    const cUsdcToken = deployerSdk.createWrappedToken(CUSDC_MOCK);
    const cUsdcHandle = await cUsdcToken.confidentialBalanceOf(deployerAccount.address);
    const cUsdcClear = await waitForDecrypt("cUSDCMock live decrypt", () =>
      cUsdcToken.balanceOf(deployerAccount.address),
    );

    if (cUsdcClear < WRAP_USDC_AMOUNT) {
      throw new Error(`Expected cUSDCMock balance >= ${WRAP_USDC_AMOUNT}, got ${cUsdcClear}`);
    }

    const remainingTbnbWei = await publicClient.getBalance({ address: deployerAccount.address });

    const summary = {
      ok: true,
      verifiedAt: new Date().toISOString(),
      chainId: chainConfig.id,
      relayerUrl: chainConfig.relayerUrl,
      deployer: deployerAccount.address,
      remainingTbnb: formatEther(remainingTbnbWei),
      decimals,
      cNvdab: {
        address: CONFIDENTIAL_NVDAB,
        encryptedHandle: cNvdabHandle,
        decryptedBaseUnits: cNvdabClear.toString(),
        decryptedFormatted: formatUnits(cNvdabClear, 6),
      },
      strangerRefusal,
      cUsdc: {
        underlyingAddress: USDC_MOCK,
        wrapperAddress: CUSDC_MOCK,
        mintTx: mintHash,
        approveTx: approveHash,
        wrapTx: wrapHash,
        encryptedHandle: cUsdcHandle,
        decryptedBaseUnits: cUsdcClear.toString(),
        decryptedFormatted: formatUnits(cUsdcClear, 6),
      },
    };

    console.log(JSON.stringify(summary, null, 2));
  } finally {
    deployerSdk?.terminate();
    strangerSdk?.terminate();
  }
}

main().catch((err) => {
  console.error("VERIFICATION_FAILED:", err?.message ?? String(err));
  if (err?.code) console.error("ERROR_CODE:", err.code);
  if (err?.cause) console.error("CAUSE:", err.cause?.message ?? String(err.cause));
  if (err?.relayerApiError) console.error("RELAYER_API_ERROR:", JSON.stringify(err.relayerApiError));
  process.exit(1);
});
