// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";

/**
 * @title ConfidentialNVDAB
 * @notice Official OpenZeppelin ERC-7984 confidential wrapper (`cNVDAB`) for
 *         demo 6-decimal `MockNVDAB` tokens, inheriting `ZamaMultiChainConfig`
 *         so coprocessor addresses resolve cleanly by `block.chainid` across
 *         local tests (31337), BSC Testnet (97), and BSC Mainnet (56).
 * @dev Note on privacy boundary:
 *      - Wrapping (`wrap`) executes a public ERC-20 `transferFrom(amount)`.
 *      - Unwrapping (`unwrap` -> KMS public decrypt -> `finalizeUnwrap`)
 *        publicly reveals the unwrapped amount.
 *      - Confidentiality holds strictly across pre-shielded balances and
 *        confidential transfers inside the ERC-7984 boundary.
 */
contract ConfidentialNVDAB is ERC7984ERC20Wrapper, ZamaMultiChainConfig {
    constructor(IERC20 underlyingToken)
        ERC7984ERC20Wrapper(underlyingToken)
        ERC7984("Confidential NVDAB", "cNVDAB")
    {}
}
