// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, euint128, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IStockPriceOracle} from "./StockPriceOracle.sol";

/**
 * @dev Exact live ABI for Zama's official Chain 97 `cUSDCMock` (verified via bytecode).
 */
interface IConfidentialUsdc {
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
    function isOperator(address holder, address spender) external view returns (bool);
}

/**
 * @dev Exact live ABI for OpenZeppelin v0.6.0-rc.0 `ERC7984ERC20Wrapper` (`ConfidentialNVDAB`).
 */
interface IConfidentialStock {
    function confidentialBalanceOf(address account) external view returns (euint64);
    function confidentialTransfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64);
    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64);
    function isOperator(address holder, address spender) external view returns (bool, euint64);
}

/**
 * @title ConfidentialAccumulationProgram
 * @notice Persistent-state confidential multi-clip equity accumulation desk (V2).
 * @dev Honest architecture & security properties:
 *      - Operates strictly on pre-shielded `cUSDCMock` (buyer) and vault-held
 *        Desk inventory of real wrapped `cNVDAB` (zero minting out of thin air).
 *        Wrapping/unwrapping reveals amounts publicly outside this contract's boundary.
 *      - Atomic settlement safety: every buying step checks the vault's encrypted
 *        `cNVDAB` balance (`shares <= vaultStockBal`) BEFORE moving a single buyer
 *        dollar, so a buyer can never pay `cUSDCMock` and receive 0 shares if Desk
 *        inventory runs low. Unused Desk shares can be withdrawn via `withdrawDeskInventory`.
 *      - Reference prices are read exclusively from `StockPriceOracle` using
 *        plaintext divisors (`FHE.div(euint128, uint128)`), never caller calldata.
 *      - Warm-slot pre-initialization runs inside `createProgram` so subsequent
 *        filled and skipped clips exhibit identical gas and identical event logs.
 *      - `clipSeq` starts at 0 and increments to 1, 2, 3... as each clip is processed.
 *      - Accumulators are salted with a non-zero random 32-bit offset (`spendSalt`)
 *        to prevent deterministic handle-collision leaks against token balance handles.
 *      - Auditor revocation rotates all 7 user-facing handles (`+ 0` / `xor false`)
 *        and blocks future clip updates. Historical handles already granted via
 *        `FHE.allow` remain permanently permitted on-chain (partial revocability);
 *        owners should also call Zama ACL `invalidateDecryptionSignaturesBefore` or
 *        `revokeDelegationForUserDecryption` to halt off-chain re-decryption.
 */
contract ConfidentialAccumulationProgram is ZamaMultiChainConfig {
    IConfidentialUsdc public immutable cUsdc;
    IConfidentialStock public immutable cStock;
    IStockPriceOracle public immutable oracle;
    address public immutable desk;

    uint64 public constant PRICE_SCALE = 1_000_000;
    uint64 public constant BPS_DENOMINATOR = 10_000;
    uint64 public constant MAX_SAFE_BUDGET = 100_000_000 * 1_000_000; // $100M (6 decimals)
    uint64 public constant SALT_BOUND = uint64(1) << 32; // random offset in [1, 2^32]

    uint256 public nextProgramId = 1;

    struct Program {
        address owner;
        address auditor;
        uint64 auditorExpiresAt;
        uint64 anchorPrice6;
        uint64 clipSeq;
        bool active;
        euint64 targetBudget;
        euint64 perClipCap;
        euint64 maxDeviationBps;
        euint64 spendSalt;
        euint64 saltedTargetBudget;
        euint64 saltedAccumulatedSpend;
        euint64 reportedSpend;
        euint64 lastClipUsdc;
        euint64 lastClipShares;
        ebool lastClipFilled;
    }

    mapping(uint256 programId => Program) private _programs;

    event ProgramCreated(uint256 indexed programId, address indexed owner, uint64 anchorPrice6);
    event ClipProcessed(uint256 indexed programId, address indexed owner, uint64 indexed clipSeq, uint64 oraclePrice6);
    event ProgramClosed(uint256 indexed programId, address indexed owner);
    event AuditorGranted(uint256 indexed programId, address indexed auditor, uint64 expiresAt);
    event AuditorRevoked(uint256 indexed programId, address indexed previousAuditor);
    event DeskInventoryWithdrawn(address indexed desk);

    error InvalidAddress();
    error ProgramNotFound();
    error NotProgramOwner();
    error NotDesk();
    error ProgramInactive();
    error BuyerOperatorNotSet();
    error DeskInventoryNotFunded();
    error InvalidAuditor();
    error InvalidExpiry();

    constructor(address cUsdc_, address cStock_, address oracle_, address desk_) {
        if (
            cUsdc_ == address(0) ||
            cStock_ == address(0) ||
            oracle_ == address(0) ||
            desk_ == address(0)
        ) {
            revert InvalidAddress();
        }
        cUsdc = IConfidentialUsdc(cUsdc_);
        cStock = IConfidentialStock(cStock_);
        oracle = IStockPriceOracle(oracle_);
        desk = desk_;
    }

    function deskInventoryReady() external view returns (bool) {
        return FHE.isInitialized(cStock.confidentialBalanceOf(address(this)));
    }

    function withdrawDeskInventory(externalEuint64 encAmount, bytes calldata inputProof) external {
        if (msg.sender != desk) revert NotDesk();
        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        FHE.allowTransient(amount, address(cStock));
        cStock.confidentialTransfer(desk, externalEuint64.wrap(euint64.unwrap(amount)), "");
        emit DeskInventoryWithdrawn(desk);
    }

    function createProgram(
        externalEuint64 encTargetBudget,
        externalEuint64 encPerClipCap,
        externalEuint64 encMaxDeviationBps,
        bytes calldata inputProof
    ) external returns (uint256 programId) {
        if (!cUsdc.isOperator(msg.sender, address(this))) revert BuyerOperatorNotSet();
        if (!FHE.isInitialized(cStock.confidentialBalanceOf(address(this)))) revert DeskInventoryNotFunded();

        (uint64 anchorPrice6,) = oracle.getPrice(address(cStock));

        programId = nextProgramId++;
        Program storage p = _programs[programId];
        p.owner = msg.sender;
        p.anchorPrice6 = anchorPrice6;
        p.clipSeq = 0;
        p.active = true;

        _initProgramCiphertexts(p, msg.sender, encTargetBudget, encPerClipCap, encMaxDeviationBps, inputProof);
        _warmTokenSlots(msg.sender);

        emit ProgramCreated(programId, msg.sender, anchorPrice6);
    }

    function executeClip(
        uint256 programId,
        externalEuint64 encClipUsdc,
        bytes calldata inputProof
    ) external {
        Program storage p = _requireActiveOwner(programId);
        (uint64 oraclePrice6,) = oracle.getPrice(address(cStock));

        uint64 upwardDriftBps = oraclePrice6 <= p.anchorPrice6
            ? 0
            : uint64(
                ((uint256(oraclePrice6 - p.anchorPrice6) * BPS_DENOMINATOR) + p.anchorPrice6 - 1) / p.anchorPrice6
            );

        euint64 clipUsdc = FHE.fromExternal(encClipUsdc, inputProof);
        (ebool canFill, euint64 execUsdc, euint64 execShares) =
            _evaluateClip(p, clipUsdc, oraclePrice6, upwardDriftBps);

        (euint64 actualUsdc, euint64 actualShares, ebool actualFilled) =
            _settleLegs(p.owner, canFill, execUsdc, execShares);

        _commitClipState(p, actualUsdc, actualShares, actualFilled);

        emit ClipProcessed(programId, p.owner, p.clipSeq, oraclePrice6);
    }

    function grantAuditor(uint256 programId, address auditor, uint64 expiresAt) external {
        Program storage p = _requireOwner(programId);
        if (auditor == address(0) || auditor == p.owner) revert InvalidAuditor();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();

        p.auditor = auditor;
        p.auditorExpiresAt = expiresAt;
        _allowUserHandles(p, auditor);

        emit AuditorGranted(programId, auditor, expiresAt);
    }

    function revokeAuditor(uint256 programId) external {
        Program storage p = _requireOwner(programId);
        address previousAuditor = p.auditor;
        p.auditor = address(0);
        p.auditorExpiresAt = 0;

        // Rotate all 7 user-facing handles so the revoked auditor cannot decrypt future
        // reads or updates. Historical handles granted earlier remain permanently readable.
        p.targetBudget = FHE.add(p.targetBudget, uint64(0));
        p.perClipCap = FHE.add(p.perClipCap, uint64(0));
        p.maxDeviationBps = FHE.add(p.maxDeviationBps, uint64(0));
        p.reportedSpend = FHE.add(p.reportedSpend, uint64(0));
        p.lastClipUsdc = FHE.add(p.lastClipUsdc, uint64(0));
        p.lastClipShares = FHE.add(p.lastClipShares, uint64(0));
        p.lastClipFilled = FHE.xor(p.lastClipFilled, FHE.asEbool(false));

        _allowThisUserHandles(p);
        _allowUserHandles(p, p.owner);

        emit AuditorRevoked(programId, previousAuditor);
    }

    function closeProgram(uint256 programId) external {
        Program storage p = _requireOwner(programId);
        p.active = false;
        emit ProgramClosed(programId, p.owner);
    }

    function getProgramMeta(uint256 programId)
        external
        view
        returns (
            address owner,
            address auditor,
            uint64 auditorExpiresAt,
            uint64 anchorPrice6,
            uint64 clipSeq,
            bool active
        )
    {
        Program storage p = _programs[programId];
        if (p.owner == address(0)) revert ProgramNotFound();
        return (p.owner, p.auditor, p.auditorExpiresAt, p.anchorPrice6, p.clipSeq, p.active);
    }

    function getProgramHandles(uint256 programId)
        external
        view
        returns (
            euint64 targetBudget,
            euint64 perClipCap,
            euint64 maxDeviationBps,
            euint64 reportedSpend,
            euint64 lastClipUsdc,
            euint64 lastClipShares,
            ebool lastClipFilled
        )
    {
        Program storage p = _programs[programId];
        if (p.owner == address(0)) revert ProgramNotFound();
        return (
            p.targetBudget,
            p.perClipCap,
            p.maxDeviationBps,
            p.reportedSpend,
            p.lastClipUsdc,
            p.lastClipShares,
            p.lastClipFilled
        );
    }

    function _initProgramCiphertexts(
        Program storage p,
        address owner,
        externalEuint64 encTargetBudget,
        externalEuint64 encPerClipCap,
        externalEuint64 encMaxDeviationBps,
        bytes calldata inputProof
    ) internal {
        euint64 maxSafe = FHE.asEuint64(MAX_SAFE_BUDGET);
        euint64 target = FHE.min(FHE.fromExternal(encTargetBudget, inputProof), maxSafe);
        euint64 clipCap = FHE.min(FHE.fromExternal(encPerClipCap, inputProof), maxSafe);
        euint64 maxDev = FHE.fromExternal(encMaxDeviationBps, inputProof);

        // Non-zero random 32-bit salt guarantees `salt + MAX_SAFE_BUDGET << uint64.max`
        // while avoiding raw-zero deterministic handle collisions.
        euint64 salt = FHE.add(FHE.randEuint64(SALT_BOUND), uint64(1));
        euint64 saltedTarget = FHE.add(target, salt);
        euint64 saltedSpend = salt;

        p.targetBudget = target;
        p.perClipCap = clipCap;
        p.maxDeviationBps = maxDev;
        p.spendSalt = salt;
        p.saltedTargetBudget = saltedTarget;
        p.saltedAccumulatedSpend = saltedSpend;
        p.reportedSpend = FHE.sub(saltedSpend, salt);
        p.lastClipUsdc = FHE.asEuint64(0);
        p.lastClipShares = FHE.asEuint64(0);
        p.lastClipFilled = FHE.asEbool(false);

        FHE.allowThis(p.spendSalt);
        FHE.allowThis(p.saltedTargetBudget);
        FHE.allowThis(p.saltedAccumulatedSpend);
        _allowThisUserHandles(p);
        _allowUserHandles(p, owner);
    }

    function _warmTokenSlots(address owner) internal {
        euint64 warmZero = FHE.asEuint64(0);
        FHE.allowTransient(warmZero, address(cUsdc));
        cUsdc.confidentialTransferFrom(owner, desk, warmZero);

        FHE.allowTransient(warmZero, address(cStock));
        cStock.confidentialTransfer(owner, externalEuint64.wrap(euint64.unwrap(warmZero)), "");
    }

    function _computeSharesSafe(
        euint64 clipUsdc,
        uint64 oraclePrice6
    ) internal returns (euint64 shares, ebool sharesValid) {
        // Plaintext divisor only (`uint128(oraclePrice6)`), widened to euint128 to prevent overflow.
        euint128 rawShares128 = FHE.div(FHE.mul(FHE.asEuint128(clipUsdc), uint128(PRICE_SCALE)), uint128(oraclePrice6));
        ebool fits = FHE.le(rawShares128, uint128(MAX_SAFE_BUDGET));
        shares = FHE.asEuint64(FHE.select(fits, rawShares128, FHE.asEuint128(0)));
        sharesValid = FHE.and(FHE.le(clipUsdc, MAX_SAFE_BUDGET), FHE.and(fits, FHE.gt(shares, uint64(0))));
    }

    function _checkClipRules(
        Program storage p,
        euint64 clipUsdc,
        uint64 upwardDriftBps
    ) internal returns (ebool rulesOk) {
        ebool withinTarget = FHE.le(
            FHE.add(FHE.asEuint128(p.saltedAccumulatedSpend), FHE.asEuint128(clipUsdc)),
            FHE.asEuint128(p.saltedTargetBudget)
        );
        rulesOk = FHE.and(
            FHE.ge(p.maxDeviationBps, upwardDriftBps),
            FHE.and(FHE.le(clipUsdc, p.perClipCap), withinTarget)
        );
    }

    function _evaluateClip(
        Program storage p,
        euint64 clipUsdc,
        uint64 oraclePrice6,
        uint64 upwardDriftBps
    ) internal returns (ebool canFill, euint64 execUsdc, euint64 execShares) {
        (euint64 shares, ebool sharesValid) = _computeSharesSafe(clipUsdc, oraclePrice6);
        euint64 vaultStockBal = cStock.confidentialBalanceOf(address(this));
        ebool deskHasStock = FHE.isInitialized(vaultStockBal) ? FHE.le(shares, vaultStockBal) : FHE.asEbool(false);
        canFill = FHE.and(FHE.and(sharesValid, deskHasStock), _checkClipRules(p, clipUsdc, upwardDriftBps));
        execUsdc = FHE.select(canFill, clipUsdc, FHE.asEuint64(0));
        execShares = FHE.select(canFill, shares, FHE.asEuint64(0));
    }

    function _settleLegs(
        address buyer,
        ebool canFill,
        euint64 execUsdc,
        euint64 execShares
    ) internal returns (euint64 actualUsdc, euint64 actualShares, ebool actualFilled) {
        FHE.allowTransient(execUsdc, address(cUsdc));
        actualUsdc = cUsdc.confidentialTransferFrom(buyer, desk, execUsdc);

        // Gate vault stock release on actual USDC payment arriving.
        ebool paidOk = FHE.and(canFill, FHE.eq(actualUsdc, execUsdc));
        euint64 gatedShares = FHE.select(paidOk, execShares, FHE.asEuint64(0));

        FHE.allowTransient(gatedShares, address(cStock));
        actualShares = cStock.confidentialTransfer(
            buyer,
            externalEuint64.wrap(euint64.unwrap(gatedShares)),
            ""
        );

        actualFilled = FHE.and(paidOk, FHE.eq(actualShares, gatedShares));
    }

    function _commitClipState(
        Program storage p,
        euint64 actualUsdc,
        euint64 actualShares,
        ebool actualFilled
    ) internal {
        p.saltedAccumulatedSpend = FHE.add(p.saltedAccumulatedSpend, actualUsdc);
        p.reportedSpend = FHE.sub(p.saltedAccumulatedSpend, p.spendSalt);
        p.lastClipUsdc = actualUsdc;
        p.lastClipShares = actualShares;
        p.lastClipFilled = actualFilled;
        p.clipSeq += 1;

        FHE.allowThis(p.saltedAccumulatedSpend);
        FHE.allowThis(p.reportedSpend);
        FHE.allowThis(p.lastClipUsdc);
        FHE.allowThis(p.lastClipShares);
        FHE.allowThis(p.lastClipFilled);

        _allowClipOutputs(p, p.owner);
        if (p.auditor != address(0) && block.timestamp < p.auditorExpiresAt) {
            _allowClipOutputs(p, p.auditor);
        }
    }

    function _allowThisUserHandles(Program storage p) internal {
        FHE.allowThis(p.targetBudget);
        FHE.allowThis(p.perClipCap);
        FHE.allowThis(p.maxDeviationBps);
        FHE.allowThis(p.reportedSpend);
        FHE.allowThis(p.lastClipUsdc);
        FHE.allowThis(p.lastClipShares);
        FHE.allowThis(p.lastClipFilled);
    }

    function _allowUserHandles(Program storage p, address account) internal {
        FHE.allow(p.targetBudget, account);
        FHE.allow(p.perClipCap, account);
        FHE.allow(p.maxDeviationBps, account);
        _allowClipOutputs(p, account);
    }

    function _allowClipOutputs(Program storage p, address account) internal {
        FHE.allow(p.reportedSpend, account);
        FHE.allow(p.lastClipUsdc, account);
        FHE.allow(p.lastClipShares, account);
        FHE.allow(p.lastClipFilled, account);
    }

    function _requireOwner(uint256 programId) internal view returns (Program storage p) {
        p = _programs[programId];
        if (p.owner == address(0)) revert ProgramNotFound();
        if (p.owner != msg.sender) revert NotProgramOwner();
    }

    function _requireActiveOwner(uint256 programId) internal view returns (Program storage p) {
        p = _requireOwner(programId);
        if (!p.active) revert ProgramInactive();
    }
}
