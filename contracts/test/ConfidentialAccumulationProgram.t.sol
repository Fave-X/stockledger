// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {FhevmHCUMeter} from "@fhevm/forge/IFhevm.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import {TypedValue} from "@fhevm/forge/TypedValue.sol";
import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {Vm} from "forge-std/Vm.sol";
import {console2} from "forge-std/console2.sol";
import {MockNVDAB} from "../src/MockNVDAB.sol";
import {ConfidentialNVDAB} from "../src/ConfidentialNVDAB.sol";
import {StockPriceOracle} from "../src/StockPriceOracle.sol";
import {ConfidentialAccumulationProgram} from "../src/ConfidentialAccumulationProgram.sol";

/**
 * @dev Test-only confidential USD mock mirroring the exact live Chain 97
 *      Zama `cUSDCMock` ABI verified on-chain:
 *      - `setOperator(address,uint48)`
 *      - `isOperator(address,address) returns (bool)`
 *      - `confidentialTransferFrom(address,address,euint64) returns (euint64)`
 */
contract TestCUSDCMock is ZamaMultiChainConfig {
    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint48)) private _operators;

    event ConfidentialTransfer(address indexed from, address indexed to, euint64 amount);
    event OperatorSet(address indexed holder, address indexed operator, uint48 until);

    error UnauthorizedSpender(address holder, address spender);

    function mintEncrypted(address to, uint64 amount) external {
        euint64 amt = FHE.asEuint64(amount);
        euint64 next = FHE.isInitialized(_balances[to]) ? FHE.add(_balances[to], amt) : amt;
        FHE.allowThis(next);
        FHE.allow(next, to);
        _balances[to] = next;
        emit ConfidentialTransfer(address(0), to, amt);
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function setOperator(address operator, uint48 until) external {
        _operators[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    function isOperator(address holder, address spender) external view returns (bool) {
        if (holder == spender) return true;
        return _operators[holder][spender] >= block.timestamp;
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64) {
        if (msg.sender != from && _operators[from][msg.sender] < block.timestamp) {
            revert UnauthorizedSpender(from, msg.sender);
        }

        euint64 fromBal = _balances[from];
        ebool canPay = FHE.le(amount, fromBal);
        euint64 transferred = FHE.select(canPay, amount, FHE.asEuint64(0));

        euint64 newFrom = FHE.sub(fromBal, transferred);
        FHE.allowThis(newFrom);
        FHE.allow(newFrom, from);
        _balances[from] = newFrom;

        euint64 toBal = FHE.isInitialized(_balances[to]) ? _balances[to] : FHE.asEuint64(0);
        euint64 newTo = FHE.add(toBal, transferred);
        FHE.allowThis(newTo);
        FHE.allow(newTo, to);
        _balances[to] = newTo;

        FHE.allowThis(transferred);
        FHE.allow(transferred, from);
        FHE.allow(transferred, to);
        FHE.allowTransient(transferred, msg.sender);

        emit ConfidentialTransfer(from, to, transferred);
        return transferred;
    }
}

contract ConfidentialAccumulationProgramTest is TestFhevm {
    MockNVDAB internal mockStock;
    ConfidentialNVDAB internal cStock;
    TestCUSDCMock internal cUsdc;
    StockPriceOracle internal oracle;
    ConfidentialAccumulationProgram internal vault;

    uint256 internal buyerKey = 0xB01E;
    uint256 internal deskKey = 0xDE5C;
    uint256 internal auditorKey = 0xA0D1;
    uint256 internal strangerKey = 0x57AA;
    uint256 internal updaterKey = 0x09DA;

    address internal buyer;
    address internal desk;
    address internal auditor;
    address internal stranger;
    address internal updater;

    uint64 internal constant PRICE_NVDA_6 = 141_380_000; // $141.38
    uint64 internal constant DESK_STOCK_SEED = 50_000 * 1e6; // 50,000 cNVDAB
    uint64 internal constant BUYER_USDC_SEED = 100_000 * 1e6; // $100,000 cUSDCMock
    uint64 internal constant TARGET_BUDGET = 25_000 * 1e6; // $25,000 hidden target
    uint64 internal constant PER_CLIP_CAP = 15_000 * 1e6; // $15,000 hidden clip cap
    uint64 internal constant MAX_DEV_BPS = 200; // 2.00% max upward drift
    uint64 internal constant CLIP_10K = 10_000 * 1e6; // $10,000 clip

    uint48 internal constant FOREVER = type(uint48).max;
    bytes32 internal constant UNLIMITED_LIMIT = ~bytes32(0);

    function setUp() public override {
        super.setUp();

        buyer = vm.addr(buyerKey);
        desk = vm.addr(deskKey);
        auditor = vm.addr(auditorKey);
        stranger = vm.addr(strangerKey);
        updater = vm.addr(updaterKey);

        mockStock = new MockNVDAB();
        cStock = new ConfidentialNVDAB(IERC20(address(mockStock)));
        cUsdc = new TestCUSDCMock();
        oracle = new StockPriceOracle(updater, 24 hours);
        vault = new ConfidentialAccumulationProgram(address(cUsdc), address(cStock), address(oracle), desk);

        vm.prank(updater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), PRICE_NVDA_6);

        // Pre-fund vault with real wrapped cNVDAB from the Desk wallet (atomic settlement, zero minting out of thin air).
        mockStock.mint(desk, DESK_STOCK_SEED);
        vm.startPrank(desk);
        mockStock.approve(address(cStock), type(uint256).max);
        cStock.wrap(address(vault), DESK_STOCK_SEED);
        vm.stopPrank();

        // Pre-fund Buyer with pre-shielded cUSDCMock.
        cUsdc.mintEncrypted(buyer, BUYER_USDC_SEED);
        vm.prank(buyer);
        cUsdc.setOperator(address(vault), FOREVER);
    }

    function _createDefaultProgram(uint64 target, uint64 clipCap, uint64 maxDevBps) internal returns (uint256) {
        TypedValue[] memory vals = new TypedValue[](3);
        vals[0] = tvUint64(target);
        vals[1] = tvUint64(clipCap);
        vals[2] = tvUint64(maxDevBps);
        EncryptedInput memory ei = encryptValues(vals, address(vault), buyer);

        vm.prank(buyer);
        return vault.createProgram(
            externalEuint64.wrap(ei._h[0]),
            externalEuint64.wrap(ei._h[1]),
            externalEuint64.wrap(ei._h[2]),
            ei._ip
        );
    }

    function _expectedShares(uint64 clipUsdc, uint64 price6) internal pure returns (uint64) {
        return uint64((uint256(clipUsdc) * 1_000_000) / uint256(price6));
    }

    function test_ThreeClipLifecycle_FillFillSilentSkip() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);
        uint64 sharesPer10k = _expectedShares(CLIP_10K, PRICE_NVDA_6);

        // Clip 1: $10K -> fills
        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c1, p1);

        // Clip 2: $10K -> fills ($20K / $25K)
        (externalEuint64 c2, bytes memory p2) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c2, p2);

        // Clip 3: $10K -> exceeds $25K target -> silent zero-fill
        (externalEuint64 c3, bytes memory p3) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c3, p3);

        (,,, euint64 spentH, euint64 lastUsdcH, euint64 lastSharesH, ebool lastFilledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(vault), buyerKey), 2 * CLIP_10K, "spent should be $20K");
        assertEq(decrypt(lastUsdcH, address(vault), buyerKey), 0, "Clip 3 USDC must be 0");
        assertEq(decrypt(lastSharesH, address(vault), buyerKey), 0, "Clip 3 shares must be 0");
        assertFalse(decrypt(lastFilledH, address(vault), buyerKey), "Clip 3 filled flag must be false");

        assertEq(
            decrypt(cUsdc.confidentialBalanceOf(buyer), address(cUsdc), buyerKey),
            BUYER_USDC_SEED - 2 * CLIP_10K,
            "Buyer cUSDC balance mismatch"
        );
        assertEq(
            decrypt(cUsdc.confidentialBalanceOf(desk), address(cUsdc), deskKey),
            2 * CLIP_10K,
            "Desk cUSDC balance mismatch"
        );
        assertEq(
            decrypt(cStock.confidentialBalanceOf(buyer), address(cStock), buyerKey),
            2 * sharesPer10k,
            "Buyer cNVDAB balance mismatch"
        );
        assertTrue(vault.deskInventoryReady(), "Vault inventory should be initialized");
    }

    function _execMeasured(uint256 pid, uint64 clipUsdc) internal returns (uint256 gasUsed, uint256 logCount) {
        (externalEuint64 encClip, bytes memory proof) = encryptUint64(clipUsdc, address(vault), buyer);
        vm.resumeGasMetering();
        vm.recordLogs();
        vm.prank(buyer);
        uint256 gStart = gasleft();
        vault.executeClip(pid, encClip, proof);
        gasUsed = gStart - gasleft();
        logCount = vm.getRecordedLogs().length;
    }

    function test_IdenticalGasAndLogCount_FilledVsSkipped() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);
        uint256 snap = vm.snapshotState();

        // Compare identical starting state: Filled Clip 1 ($10K) vs Skipped Clip 1 ($20K > $15K cap)
        (uint256 gasFill, uint256 logsFill) = _execMeasured(pid, CLIP_10K);
        vm.revertToState(snap);
        (uint256 gasSkip, uint256 logsSkip) = _execMeasured(pid, 20_000 * 1e6);

        console2.log("Same-state Clip 1 (fill) gas:", gasFill, "logs:", logsFill);
        console2.log("Same-state Clip 1 (skip) gas:", gasSkip, "logs:", logsSkip);
        assertEq(logsFill, logsSkip, "Log count diff between fill and skip from same state");
        uint256 sameStateDiff = gasFill > gasSkip ? gasFill - gasSkip : gasSkip - gasFill;
        assertLe(sameStateDiff, 256, "Unexpected gas diff between fill and skip from same state");

        // Run full sequential 3-clip lifecycle (Clip 1 fill -> Clip 2 fill -> Clip 3 capped skip)
        vm.revertToState(snap);
        (uint256 gas1, uint256 logs1) = _execMeasured(pid, CLIP_10K);
        (uint256 gas2, uint256 logs2) = _execMeasured(pid, CLIP_10K);
        (uint256 gas3, uint256 logs3) = _execMeasured(pid, CLIP_10K);

        console2.log("Seq Clip 1 (fill) gas:", gas1, "logs:", logs1);
        console2.log("Seq Clip 2 (fill) gas:", gas2, "logs:", logs2);
        console2.log("Seq Clip 3 (skip) gas:", gas3, "logs:", logs3);

        assertEq(logs1, logs2, "Log count diff between Clip 1 and Clip 2");
        assertEq(logs2, logs3, "Log count diff between Clip 2 (fill) and Clip 3 (skip)");
        uint256 diff23 = gas2 > gas3 ? gas2 - gas3 : gas3 - gas2;
        assertLe(diff23, 256, "Unexpected gas diff between Clip 2 (fill) and Clip 3 (skip)");
    }

    function test_OutOfDeviationPrice_SilentZeroFill() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);

        // +3% jump > 2% max deviation -> silent zero-fill
        uint64 highPrice = uint64((uint256(PRICE_NVDA_6) * 103) / 100);
        vm.prank(updater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), highPrice);

        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c1, p1);

        (,,, euint64 spentH,,, ebool filledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(vault), buyerKey), 0, "Should skip on +3% jump");
        assertFalse(decrypt(filledH, address(vault), buyerKey), "Filled flag should be false");

        // -2% dip below anchor -> fills cleanly
        uint64 dipPrice = uint64((uint256(PRICE_NVDA_6) * 98) / 100);
        vm.prank(updater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), dipPrice);

        (externalEuint64 c2, bytes memory p2) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c2, p2);

        (,,, euint64 spentH2,, euint64 sharesH2, ebool filledH2) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH2, address(vault), buyerKey), CLIP_10K, "Should fill on -2% dip");
        assertEq(decrypt(sharesH2, address(vault), buyerKey), _expectedShares(CLIP_10K, dipPrice));
        assertTrue(decrypt(filledH2, address(vault), buyerKey));
    }

    function test_PerClipCapExceeded_SilentZeroFill() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);

        // $20K > $15K hidden per-clip cap -> silent skip
        (externalEuint64 c1, bytes memory p1) = encryptUint64(20_000 * 1e6, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c1, p1);

        (,,, euint64 spentH,,, ebool filledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(vault), buyerKey), 0);
        assertFalse(decrypt(filledH, address(vault), buyerKey));

        // Follow-up $10K clip still fills cleanly
        (externalEuint64 c2, bytes memory p2) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c2, p2);

        (,,, euint64 spentH2,,, ebool filledH2) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH2, address(vault), buyerKey), CLIP_10K);
        assertTrue(decrypt(filledH2, address(vault), buyerKey));
    }

    function test_InsufficientBuyerBalance_NoFreeShares() public {
        // Create a second underfunded buyer with only $5K cUSDCMock.
        uint256 poorKey = 0x9001;
        address poorBuyer = vm.addr(poorKey);
        cUsdc.mintEncrypted(poorBuyer, 5_000 * 1e6);
        vm.prank(poorBuyer);
        cUsdc.setOperator(address(vault), FOREVER);

        TypedValue[] memory vals = new TypedValue[](3);
        vals[0] = tvUint64(TARGET_BUDGET);
        vals[1] = tvUint64(PER_CLIP_CAP);
        vals[2] = tvUint64(MAX_DEV_BPS);
        EncryptedInput memory ei = encryptValues(vals, address(vault), poorBuyer);
        vm.prank(poorBuyer);
        uint256 pid = vault.createProgram(
            externalEuint64.wrap(ei._h[0]),
            externalEuint64.wrap(ei._h[1]),
            externalEuint64.wrap(ei._h[2]),
            ei._ip
        );

        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), poorBuyer);
        vm.prank(poorBuyer);
        vault.executeClip(pid, c1, p1);

        (,,, euint64 spentH, euint64 lastUsdcH, euint64 lastSharesH, ebool filledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(vault), poorKey), 0);
        assertEq(decrypt(lastUsdcH, address(vault), poorKey), 0);
        assertEq(decrypt(lastSharesH, address(vault), poorKey), 0);
        assertFalse(decrypt(filledH, address(vault), poorKey));
        assertEq(decrypt(cStock.confidentialBalanceOf(poorBuyer), address(cStock), poorKey), 0);
        assertEq(decrypt(cUsdc.confidentialBalanceOf(poorBuyer), address(cUsdc), poorKey), 5_000 * 1e6);
    }

    function test_OverflowAndBoundarySafety() public {
        uint256 pid = _createDefaultProgram(type(uint64).max, type(uint64).max, MAX_DEV_BPS);

        // Clip above MAX_SAFE_BUDGET must silently zero-fill without reverting or overflowing.
        uint64 oversized = uint64(vault.MAX_SAFE_BUDGET()) + 1;
        (externalEuint64 c1, bytes memory p1) = encryptUint64(oversized, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c1, p1);

        (,,, euint64 spentH,,, ebool filledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(vault), buyerKey), 0);
        assertFalse(decrypt(filledH, address(vault), buyerKey));
    }

    function test_AuditorPass_GrantExpireRevokeRotationAndStrangerRefusal() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);

        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c1, p1);

        (euint64 t0,,, euint64 spent0,,,) = vault.getProgramHandles(pid);

        // Stranger refused before auditor grant
        assertTrue(_expectDecryptReverts(spent0, address(vault), strangerKey), "Stranger decrypted state");
        assertTrue(_expectDecryptReverts(t0, address(vault), auditorKey), "Unapproved auditor decrypted target");

        // Grant auditor for 1 hour
        uint64 expiry = uint64(block.timestamp + 1 hours);
        vm.prank(buyer);
        vault.grantAuditor(pid, auditor, expiry);
        assertEq(decrypt(t0, address(vault), auditorKey), TARGET_BUDGET);
        assertEq(decrypt(spent0, address(vault), auditorKey), CLIP_10K);

        // Advance past expiry and run Clip 2 -> expired auditor must be refused on NEW handles
        vm.warp(expiry + 10);
        vm.prank(updater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), PRICE_NVDA_6);
        (externalEuint64 c2, bytes memory p2) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c2, p2);

        (,,, euint64 spentAfterExpiry,,,) = vault.getProgramHandles(pid);
        assertTrue(
            _expectDecryptReverts(spentAfterExpiry, address(vault), auditorKey),
            "Expired auditor decrypted new clip handle"
        );
        assertEq(decrypt(spentAfterExpiry, address(vault), buyerKey), 2 * CLIP_10K);

        // Revoke auditor -> rotates ALL 7 user handles; revoked auditor blocked on rotated handles
        vm.prank(buyer);
        vault.revokeAuditor(pid);
        (euint64 tRot,,, euint64 spentRot,,, ebool filledRot) = vault.getProgramHandles(pid);
        assertTrue(_expectDecryptReverts(tRot, address(vault), auditorKey), "Revoked auditor read rotated target");
        assertTrue(_expectDecryptReverts(spentRot, address(vault), auditorKey), "Revoked auditor read rotated spent");
        assertEq(decrypt(tRot, address(vault), buyerKey), TARGET_BUDGET);
        assertEq(decrypt(spentRot, address(vault), buyerKey), 2 * CLIP_10K);
        assertTrue(decrypt(filledRot, address(vault), buyerKey));
    }

    function test_OracleSecurityAndStaleness() public {
        // Unauthorized caller cannot update price
        vm.prank(stranger);
        vm.expectRevert(StockPriceOracle.Unauthorized.selector);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), 1);

        // Zero price rejected
        vm.prank(updater);
        vm.expectRevert(StockPriceOracle.InvalidPrice.selector);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), 0);

        // Stale price rejected after maxStaleness
        vm.warp(block.timestamp + 24 hours + 1);
        vm.expectRevert();
        oracle.getPrice(address(cStock));
    }

    function test_HCUBenchmarkReport() public {
        // Create program
        TypedValue[] memory vals = new TypedValue[](3);
        vals[0] = tvUint64(TARGET_BUDGET);
        vals[1] = tvUint64(PER_CLIP_CAP);
        vals[2] = tvUint64(MAX_DEV_BPS);
        EncryptedInput memory ei = encryptValues(vals, address(vault), buyer);

        resetHCU();
        vm.prank(buyer);
        uint256 pid = vault.createProgram(
            externalEuint64.wrap(ei._h[0]),
            externalEuint64.wrap(ei._h[1]),
            externalEuint64.wrap(ei._h[2]),
            ei._ip
        );
        FhevmHCUMeter memory createHcu = lastHCU();

        // Filled clip
        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), buyer);
        resetHCU();
        vm.prank(buyer);
        vault.executeClip(pid, c1, p1);
        FhevmHCUMeter memory fillHcu = lastHCU();

        // Advance to Clip 3 (skipped)
        (externalEuint64 c2, bytes memory p2) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, c2, p2);

        (externalEuint64 c3, bytes memory p3) = encryptUint64(CLIP_10K, address(vault), buyer);
        resetHCU();
        vm.prank(buyer);
        vault.executeClip(pid, c3, p3);
        FhevmHCUMeter memory skipHcu = lastHCU();

        // Grant + Revoke auditor
        resetHCU();
        vm.prank(buyer);
        vault.grantAuditor(pid, auditor, uint64(block.timestamp + 1 hours));
        FhevmHCUMeter memory grantHcu = lastHCU();

        resetHCU();
        vm.prank(buyer);
        vault.revokeAuditor(pid);
        FhevmHCUMeter memory revokeHcu = lastHCU();

        console2.log("=== HCU BENCHMARK REPORT ===");
        console2.log("createProgram global:", createHcu.transaction, "depth:", createHcu.maxHandle);
        console2.log("executeClip (fill) global:", fillHcu.transaction, "depth:", fillHcu.maxHandle);
        console2.log("executeClip (skip) global:", skipHcu.transaction, "depth:", skipHcu.maxHandle);
        console2.log("grantAuditor global:", grantHcu.transaction, "depth:", grantHcu.maxHandle);
        console2.log("revokeAuditor global:", revokeHcu.transaction, "depth:", revokeHcu.maxHandle);

        assertLt(createHcu.transaction, 20_000_000, "createProgram exceeded 20M global HCU");
        assertLt(createHcu.maxHandle, 5_000_000, "createProgram exceeded 5M depth HCU");
        assertLt(fillHcu.transaction, 20_000_000, "fill exceeded 20M global HCU");
        assertLt(fillHcu.maxHandle, 5_000_000, "fill exceeded 5M depth HCU");
        assertLt(skipHcu.transaction, 20_000_000, "skip exceeded 20M global HCU");
        assertLt(skipHcu.maxHandle, 5_000_000, "skip exceeded 5M depth HCU");
        assertEq(fillHcu.transaction, skipHcu.transaction, "Fill vs skip global HCU mismatch");
        assertEq(fillHcu.maxHandle, skipHcu.maxHandle, "Fill vs skip depth HCU mismatch");
    }

    function _execVaultMeasured(
        ConfidentialAccumulationProgram targetVault,
        uint256 pid,
        uint64 clipUsdc,
        address caller
    ) internal returns (uint256 gasUsed, uint256 logCount) {
        (externalEuint64 encClip, bytes memory proof) = encryptUint64(clipUsdc, address(targetVault), caller);
        vm.resumeGasMetering();
        vm.recordLogs();
        vm.prank(caller);
        uint256 gStart = gasleft();
        targetVault.executeClip(pid, encClip, proof);
        gasUsed = gStart - gasleft();
        logCount = vm.getRecordedLogs().length;
    }

    function _assertZeroClipResult(
        ConfidentialAccumulationProgram targetVault,
        uint256 pid,
        uint256 ownerKey
    ) internal {
        (,,, euint64 spentH, euint64 lastUsdcH, euint64 lastSharesH, ebool filledH) = targetVault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(targetVault), ownerKey), 0, "Spend must remain 0");
        assertEq(decrypt(lastUsdcH, address(targetVault), ownerKey), 0, "Last USDC must be 0");
        assertEq(decrypt(lastSharesH, address(targetVault), ownerKey), 0, "Last shares must be 0");
        assertFalse(decrypt(filledH, address(targetVault), ownerKey), "Filled flag must be false");
    }

    function test_InsufficientDeskInventory_AtomicNoBuyerLoss() public {
        // Deploy a fresh vault seeded with only 50 cNVDAB (~$7,069 at $141.38/share).
        ConfidentialAccumulationProgram thinVault =
            new ConfidentialAccumulationProgram(address(cUsdc), address(cStock), address(oracle), desk);

        mockStock.mint(desk, 50 * 1e6);
        vm.startPrank(desk);
        mockStock.approve(address(cStock), 50 * 1e6);
        cStock.wrap(address(thinVault), 50 * 1e6);
        vm.stopPrank();

        address buyer2 = vm.addr(0xB02E);
        cUsdc.mintEncrypted(buyer2, BUYER_USDC_SEED);
        vm.prank(buyer2);
        cUsdc.setOperator(address(thinVault), FOREVER);

        TypedValue[] memory vals = new TypedValue[](3);
        vals[0] = tvUint64(TARGET_BUDGET);
        vals[1] = tvUint64(PER_CLIP_CAP);
        vals[2] = tvUint64(MAX_DEV_BPS);
        EncryptedInput memory ei = encryptValues(vals, address(thinVault), buyer2);
        vm.prank(buyer2);
        uint256 pid = thinVault.createProgram(
            externalEuint64.wrap(ei._h[0]),
            externalEuint64.wrap(ei._h[1]),
            externalEuint64.wrap(ei._h[2]),
            ei._ip
        );

        uint64 deskUsdcBefore = decrypt(cUsdc.confidentialBalanceOf(desk), address(cUsdc), deskKey);
        uint256 snap = vm.snapshotState();

        // Attempt a $10,000 clip (~70.73 shares needed > 50 shares available in thinVault).
        (uint256 thinSkipGas, uint256 thinSkipLogs) = _execVaultMeasured(thinVault, pid, CLIP_10K, buyer2);

        _assertZeroClipResult(thinVault, pid, 0xB02E);

        // Buyer must retain 100% of cUSDCMock and Desk must receive $0.
        assertEq(
            decrypt(cUsdc.confidentialBalanceOf(buyer2), address(cUsdc), 0xB02E),
            BUYER_USDC_SEED,
            "Buyer lost cUSDCMock on desk shortfall"
        );
        assertEq(
            decrypt(cStock.confidentialBalanceOf(buyer2), address(cStock), 0xB02E),
            0,
            "Buyer should receive 0 shares"
        );
        assertEq(
            decrypt(cUsdc.confidentialBalanceOf(desk), address(cUsdc), deskKey),
            deskUsdcBefore,
            "Desk must receive $0 on shortfall"
        );

        // Compare from identical starting state: $5,000 clip that fits the 50-share inventory.
        vm.revertToState(snap);
        (uint256 fillGas, uint256 fillLogs) = _execVaultMeasured(thinVault, pid, 5_000 * 1e6, buyer2);

        assertEq(thinSkipLogs, fillLogs, "Log count mismatch between shortfall skip and fill");
        uint256 gasDiff = thinSkipGas > fillGas ? thinSkipGas - fillGas : fillGas - thinSkipGas;
        assertLe(gasDiff, 256, "Unexpected gas diff between shortfall skip and fill");
    }

    function test_DeskWithdrawInventory_AndUnauthorizedReverts() public {
        uint64 withdrawAmt = 1_000 * 1e6;
        (externalEuint64 encW, bytes memory proofW) = encryptUint64(withdrawAmt, address(vault), stranger);
        vm.prank(stranger);
        vm.expectRevert(ConfidentialAccumulationProgram.NotDesk.selector);
        vault.withdrawDeskInventory(encW, proofW);

        (externalEuint64 encDesk, bytes memory proofDesk) = encryptUint64(withdrawAmt, address(vault), desk);
        vm.prank(desk);
        vault.withdrawDeskInventory(encDesk, proofDesk);

        assertEq(
            decrypt(cStock.confidentialBalanceOf(desk), address(cStock), deskKey),
            withdrawAmt,
            "Desk should receive withdrawn cNVDAB"
        );
    }

    function test_CloseProgram_BlocksFutureClipsAndOwnerOnly() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);

        vm.prank(stranger);
        vm.expectRevert(ConfidentialAccumulationProgram.NotProgramOwner.selector);
        vault.closeProgram(pid);

        vm.prank(buyer);
        vault.closeProgram(pid);

        (,,,,, bool active) = vault.getProgramMeta(pid);
        assertFalse(active, "Program should be inactive after close");

        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vm.expectRevert(ConfidentialAccumulationProgram.ProgramInactive.selector);
        vault.executeClip(pid, c1, p1);
    }

    function test_UnauthorizedCallerReverts() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);

        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), stranger);
        vm.prank(stranger);
        vm.expectRevert(ConfidentialAccumulationProgram.NotProgramOwner.selector);
        vault.executeClip(pid, c1, p1);

        vm.prank(stranger);
        vm.expectRevert(ConfidentialAccumulationProgram.NotProgramOwner.selector);
        vault.grantAuditor(pid, auditor, uint64(block.timestamp + 1 hours));

        vm.prank(stranger);
        vm.expectRevert(ConfidentialAccumulationProgram.NotProgramOwner.selector);
        vault.revokeAuditor(pid);

        vm.expectRevert(ConfidentialAccumulationProgram.ProgramNotFound.selector);
        vault.getProgramMeta(999);

        vm.expectRevert(ConfidentialAccumulationProgram.ProgramNotFound.selector);
        vault.getProgramHandles(999);
    }

    function test_AuditorValidationErrors() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);
        uint64 futureExpiry = uint64(block.timestamp + 1 hours);

        vm.prank(buyer);
        vm.expectRevert(ConfidentialAccumulationProgram.InvalidAuditor.selector);
        vault.grantAuditor(pid, address(0), futureExpiry);

        vm.prank(buyer);
        vm.expectRevert(ConfidentialAccumulationProgram.InvalidAuditor.selector);
        vault.grantAuditor(pid, buyer, futureExpiry);

        vm.prank(buyer);
        vm.expectRevert(ConfidentialAccumulationProgram.InvalidExpiry.selector);
        vault.grantAuditor(pid, auditor, uint64(block.timestamp));
    }

    function test_CreateProgramPreconditions() public {
        address unapproved = vm.addr(0x7777);
        TypedValue[] memory vals = new TypedValue[](3);
        vals[0] = tvUint64(TARGET_BUDGET);
        vals[1] = tvUint64(PER_CLIP_CAP);
        vals[2] = tvUint64(MAX_DEV_BPS);
        EncryptedInput memory ei = encryptValues(vals, address(vault), unapproved);
        vm.prank(unapproved);
        vm.expectRevert(ConfidentialAccumulationProgram.BuyerOperatorNotSet.selector);
        vault.createProgram(
            externalEuint64.wrap(ei._h[0]),
            externalEuint64.wrap(ei._h[1]),
            externalEuint64.wrap(ei._h[2]),
            ei._ip
        );

        ConfidentialAccumulationProgram emptyVault =
            new ConfidentialAccumulationProgram(address(cUsdc), address(cStock), address(oracle), desk);
        assertFalse(emptyVault.deskInventoryReady(), "Empty vault should not be ready");
        vm.prank(buyer);
        cUsdc.setOperator(address(emptyVault), FOREVER);

        EncryptedInput memory ei2 = encryptValues(vals, address(emptyVault), buyer);
        vm.prank(buyer);
        vm.expectRevert(ConfidentialAccumulationProgram.DeskInventoryNotFunded.selector);
        emptyVault.createProgram(
            externalEuint64.wrap(ei2._h[0]),
            externalEuint64.wrap(ei2._h[1]),
            externalEuint64.wrap(ei2._h[2]),
            ei2._ip
        );
    }

    function test_ClipSeqStartsAtZeroAndEmitsOneTwoThree() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);
        (,,,, uint64 seq0,) = vault.getProgramMeta(pid);
        assertEq(seq0, 0, "clipSeq must start at 0 before first clip");

        for (uint64 expected = 1; expected <= 3; expected++) {
            (externalEuint64 c, bytes memory p) = encryptUint64(CLIP_10K, address(vault), buyer);
            vm.prank(buyer);
            vault.executeClip(pid, c, p);
            (,,,, uint64 seqAfter,) = vault.getProgramMeta(pid);
            assertEq(seqAfter, expected, "clipSeq mismatch after clip");
        }
    }

    function test_ZeroClipAmount_SilentZeroFill() public {
        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);
        (externalEuint64 cZero, bytes memory pZero) = encryptUint64(0, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, cZero, pZero);

        (,,, euint64 spentH, euint64 lastUsdcH, euint64 lastSharesH, ebool filledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(spentH, address(vault), buyerKey), 0);
        assertEq(decrypt(lastUsdcH, address(vault), buyerKey), 0);
        assertEq(decrypt(lastSharesH, address(vault), buyerKey), 0);
        assertFalse(decrypt(filledH, address(vault), buyerKey));
    }

    function test_MultiBuyerIsolation() public {
        uint256 buyer2Key = 0xB03E;
        address buyer2 = vm.addr(buyer2Key);
        cUsdc.mintEncrypted(buyer2, BUYER_USDC_SEED);
        vm.prank(buyer2);
        cUsdc.setOperator(address(vault), FOREVER);

        uint256 pid1 = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, MAX_DEV_BPS);

        TypedValue[] memory vals2 = new TypedValue[](3);
        vals2[0] = tvUint64(40_000 * 1e6);
        vals2[1] = tvUint64(20_000 * 1e6);
        vals2[2] = tvUint64(MAX_DEV_BPS);
        EncryptedInput memory ei2 = encryptValues(vals2, address(vault), buyer2);
        vm.prank(buyer2);
        uint256 pid2 = vault.createProgram(
            externalEuint64.wrap(ei2._h[0]),
            externalEuint64.wrap(ei2._h[1]),
            externalEuint64.wrap(ei2._h[2]),
            ei2._ip
        );

        (externalEuint64 c1, bytes memory p1) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid1, c1, p1);

        (externalEuint64 c2, bytes memory p2) = encryptUint64(15_000 * 1e6, address(vault), buyer2);
        vm.prank(buyer2);
        vault.executeClip(pid2, c2, p2);

        (,,, euint64 spent1,,,) = vault.getProgramHandles(pid1);
        (,,, euint64 spent2,,,) = vault.getProgramHandles(pid2);
        assertEq(decrypt(spent1, address(vault), buyerKey), CLIP_10K);
        assertEq(decrypt(spent2, address(vault), buyer2Key), 15_000 * 1e6);
        assertTrue(_expectDecryptReverts(spent2, address(vault), buyerKey), "Buyer 1 read Buyer 2 spend");
        assertTrue(_expectDecryptReverts(spent1, address(vault), buyer2Key), "Buyer 2 read Buyer 1 spend");
    }

    function test_OracleAdminControls() public {
        address newUpdater = vm.addr(0x09DB);
        vm.prank(stranger);
        vm.expectRevert(StockPriceOracle.Unauthorized.selector);
        oracle.setUpdater(newUpdater);

        vm.expectRevert(StockPriceOracle.InvalidAddress.selector);
        oracle.setUpdater(address(0));

        oracle.setUpdater(newUpdater);
        assertEq(oracle.updater(), newUpdater);

        vm.prank(stranger);
        vm.expectRevert(StockPriceOracle.Unauthorized.selector);
        oracle.setMaxStaleness(30 days);

        vm.expectRevert(StockPriceOracle.InvalidStaleness.selector);
        oracle.setMaxStaleness(0);

        oracle.setMaxStaleness(30 days);
        vm.prank(newUpdater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), PRICE_NVDA_6);

        vm.warp(block.timestamp + 29 days);
        (uint64 pValid,) = oracle.getPrice(address(cStock));
        assertEq(pValid, PRICE_NVDA_6);

        vm.warp(block.timestamp + 1 days + 1);
        vm.expectRevert();
        oracle.getPrice(address(cStock));
    }

    /// forge-config: default.fuzz.runs = 24
    function testFuzz_BudgetCapAndShareMathSafe(uint64 rawTarget, uint64 rawClip, uint64 rawPrice) public {
        uint64 target = uint64(bound(rawTarget, 1e6, 50_000_000 * 1e6));
        uint64 clip = uint64(bound(rawClip, 1e6, 50_000_000 * 1e6));
        uint64 price6 = uint64(bound(rawPrice, 1e6, 10_000 * 1e6));

        // Ensure fresh test balances large enough for the fuzzed clip
        vm.prank(updater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), price6);

        uint256 pid = _createDefaultProgram(target, type(uint64).max, MAX_DEV_BPS);
        (externalEuint64 encClip, bytes memory proof) = encryptUint64(clip, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, encClip, proof);

        uint64 expShares = _expectedShares(clip, price6);
        bool shouldFill = clip <= target && clip <= BUYER_USDC_SEED && expShares > 0 && expShares <= DESK_STOCK_SEED;

        (,,, euint64 spentH, euint64 lastUsdcH, euint64 lastSharesH, ebool filledH) = vault.getProgramHandles(pid);
        bool filled = decrypt(filledH, address(vault), buyerKey);
        assertEq(filled, shouldFill, "Fuzz fill outcome mismatch");
        assertEq(decrypt(spentH, address(vault), buyerKey), shouldFill ? clip : 0);
        assertEq(decrypt(lastUsdcH, address(vault), buyerKey), shouldFill ? clip : 0);
        assertEq(decrypt(lastSharesH, address(vault), buyerKey), shouldFill ? expShares : 0);
        assertEq(
            decrypt(cUsdc.confidentialBalanceOf(buyer), address(cUsdc), buyerKey),
            shouldFill ? BUYER_USDC_SEED - clip : BUYER_USDC_SEED
        );
    }

    /// forge-config: default.fuzz.runs = 24
    function testFuzz_PriceDriftGuard(uint16 rawDriftBps, uint16 rawMaxDevBps) public {
        uint64 driftBps = uint64(bound(rawDriftBps, 0, 2000));
        uint64 maxDevBps = uint64(bound(rawMaxDevBps, 0, 1500));

        uint256 pid = _createDefaultProgram(TARGET_BUDGET, PER_CLIP_CAP, maxDevBps);

        uint64 movedPrice6 = uint64((uint256(PRICE_NVDA_6) * (10_000 + driftBps)) / 10_000);
        vm.prank(updater);
        oracle.setPrice(address(cStock), bytes32("NVDAb"), movedPrice6);

        uint64 computedUpwardBps = movedPrice6 <= PRICE_NVDA_6
            ? 0
            : uint64(((uint256(movedPrice6 - PRICE_NVDA_6) * 10_000) + PRICE_NVDA_6 - 1) / PRICE_NVDA_6);
        bool shouldFill = computedUpwardBps <= maxDevBps;

        (externalEuint64 encClip, bytes memory proof) = encryptUint64(CLIP_10K, address(vault), buyer);
        vm.prank(buyer);
        vault.executeClip(pid, encClip, proof);

        (,,, euint64 spentH,,, ebool filledH) = vault.getProgramHandles(pid);
        assertEq(decrypt(filledH, address(vault), buyerKey), shouldFill, "Fuzz drift fill mismatch");
        assertEq(decrypt(spentH, address(vault), buyerKey), shouldFill ? CLIP_10K : 0);
    }

    function _expectDecryptReverts(euint64 handle, address contractAddr, uint256 key) internal returns (bool) {
        try this.helperDecrypt(handle, contractAddr, key) returns (uint64) {
            return false;
        } catch {
            return true;
        }
    }

    function helperDecrypt(euint64 handle, address contractAddr, uint256 key) external returns (uint64) {
        return decrypt(handle, contractAddr, key);
    }
}
