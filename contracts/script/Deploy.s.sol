// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {PendingGuard} from "../src/PendingGuard.sol";
import {XLayer} from "../src/Constants.sol";

/// @notice Deploy PendingGuard to X Layer mainnet (chainId 196).
/// Usage:
///   export PRIVATE_KEY=0x...
///   forge script script/Deploy.s.sol:Deploy --rpc-url https://rpc.xlayer.tech --broadcast --chain 196
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);

        // Real X Layer container opener from @tapekit/kernel config
        PendingGuard guard = new PendingGuard(XLayer.OPENER);

        console2.log("PendingGuard deployed at:", address(guard));
        console2.log("Opener:", XLayer.OPENER);
        console2.log("SiteRegistry:", XLayer.SITE_REGISTRY);
        console2.log("ChainId expected: 196");

        vm.stopBroadcast();
    }
}
