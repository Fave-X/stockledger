// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockNVDAB
 * @notice Clean, non-multiplier 6-decimal ERC-20 mock representing NVDAb for
 *         BSC Testnet (Chain ID 97) confidentiality demos.
 * @dev Real BNB Chain bStocks (e.g. NVDAB, GOOGLb, TSLAB) apply dividends and
 *      stock splits through a BEP-677 on-chain share multiplier
 *      (`Tokens * Multiplier = Shares Owned`). Wrapping a real BEP-677 token
 *      in a fixed 1:1 ERC7984ERC20Wrapper would silently drift whenever the
 *      multiplier changes. Production mainnet deployment MUST use a
 *      multiplier-aware wrapper. This mock intentionally uses fixed 6 decimals
 *      to align with Zama's official cUSDCMock (0xbD87...e78).
 */
contract MockNVDAB is ERC20 {
    uint256 public constant MAX_FAUCET_MINT = 1_000_000 * 1e6;

    error FaucetCapExceeded(uint256 requested, uint256 maxAllowed);

    constructor() ERC20("Mock NVIDIA bStock", "mNVDAB") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /**
     * @notice Public testnet faucet mint (capped per call).
     */
    function mint(address to, uint256 amount) external {
        if (amount > MAX_FAUCET_MINT) {
            revert FaucetCapExceeded(amount, MAX_FAUCET_MINT);
        }
        _mint(to, amount);
    }
}
