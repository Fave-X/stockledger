// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {StockPriceOracle} from "../src/StockPriceOracle.sol";
import {ConfidentialAccumulationProgram} from "../src/ConfidentialAccumulationProgram.sol";

contract DeployPhase2 is Script {
    address internal constant CUSDC_MOCK = 0xbD875FBC6048461f703691793049Da082CeF9e78;
    address internal constant CONFIDENTIAL_NVDAB = 0x5bFe4098da470978D7558Bf80c61DA51CA49B73D;
    uint64 internal constant INITIAL_NVDA_PRICE_6 = 141_380_000; // $141.38 reference price

    function run() external returns (StockPriceOracle oracle, ConfidentialAccumulationProgram vault) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address desk = vm.envAddress("DESK_ADDRESS");

        vm.startBroadcast(deployerKey);

        oracle = new StockPriceOracle(deployer, 24 hours);
        oracle.setPrice(CONFIDENTIAL_NVDAB, bytes32("NVDAb"), INITIAL_NVDA_PRICE_6);

        vault = new ConfidentialAccumulationProgram(
            CUSDC_MOCK,
            CONFIDENTIAL_NVDAB,
            address(oracle),
            desk
        );

        vm.stopBroadcast();

        console2.log("StockPriceOracle deployed at:", address(oracle));
        console2.log("ConfidentialAccumulationProgram deployed at:", address(vault));
        console2.log("Desk seller wallet:", desk);
    }
}
