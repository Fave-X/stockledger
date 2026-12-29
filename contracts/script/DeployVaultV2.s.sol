// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {ConfidentialAccumulationProgram} from "../src/ConfidentialAccumulationProgram.sol";

/**
 * @title DeployVaultV2
 * @notice Deploys ConfidentialAccumulationProgram V2 (atomic vault-held Desk inventory +
 *         0-indexed clipSeq) reusing the existing Sourcify-verified MockNVDAB,
 *         ConfidentialNVDAB, StockPriceOracle, and Zama cUSDCMock on Chain ID 97.
 */
contract DeployVaultV2 is Script {
    address internal constant CUSDC_MOCK = 0xbD875FBC6048461f703691793049Da082CeF9e78;
    address internal constant CONFIDENTIAL_NVDAB = 0x5bFe4098da470978D7558Bf80c61DA51CA49B73D;
    address internal constant ORACLE_ADDRESS = 0xA14F5315c4A904373CA33dD0Bd8FBFF578956a44;

    function run() external returns (ConfidentialAccumulationProgram vault) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address desk = vm.envAddress("DESK_ADDRESS");

        vm.startBroadcast(deployerKey);

        vault = new ConfidentialAccumulationProgram(
            CUSDC_MOCK,
            CONFIDENTIAL_NVDAB,
            ORACLE_ADDRESS,
            desk
        );

        vm.stopBroadcast();

        console2.log("ConfidentialAccumulationProgram V2 deployed at:", address(vault));
        console2.log("Reusing StockPriceOracle:", ORACLE_ADDRESS);
        console2.log("Reusing ConfidentialNVDAB:", CONFIDENTIAL_NVDAB);
        console2.log("Desk seller wallet:", desk);
    }
}
