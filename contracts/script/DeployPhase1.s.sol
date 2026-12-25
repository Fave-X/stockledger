// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {MockNVDAB} from "../src/MockNVDAB.sol";
import {ConfidentialNVDAB} from "../src/ConfidentialNVDAB.sol";

/**
 * @title DeployPhase1
 * @notice Deploys MockNVDAB (6-decimal testnet demo token) and ConfidentialNVDAB
 *         (ERC-7984 wrapper with ZamaMultiChainConfig) to BSC Testnet (Chain ID 97).
 * @dev Set DEPLOYER_PRIVATE_KEY in your environment — never commit keys.
 */
contract DeployPhase1 is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(deployerKey);

        MockNVDAB mockToken = new MockNVDAB();
        ConfidentialNVDAB cToken = new ConfidentialNVDAB(IERC20(address(mockToken)));

        vm.stopBroadcast();

        console2.log("Chain ID:", block.chainid);
        console2.log("MockNVDAB (mNVDAB):", address(mockToken));
        console2.log("ConfidentialNVDAB (cNVDAB):", address(cToken));
    }
}
