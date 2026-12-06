// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {PendingGuard} from "../src/PendingGuard.sol";
import {MockCircuitNFT} from "../src/MockCircuitNFT.sol";
import {MockContainer} from "../src/MockContainer.sol";

/// @notice Deploy full TapeGuard demo stack to X Layer Testnet (chain 195).
/// Usage:
///   PRIVATE_KEY=0x... forge script script/DeployDemo.s.sol:DeployDemo \
///     --rpc-url https://testrpc.xlayer.tech --broadcast --chain 195
contract DeployDemo is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);

        // 1. Deploy mock NFT — judges mint a token to become a "Circuit holder"
        MockCircuitNFT nft = new MockCircuitNFT();
        console2.log("MockCircuitNFT:", address(nft));

        // 2. Mint token #1 to the deployer
        uint256 tokenId = nft.mint();
        console2.log("Minted Circuit NFT tokenId:", tokenId);

        // 3. Deploy mock container bound to that token
        MockContainer container = new MockContainer(address(nft), tokenId);
        console2.log("MockContainer:", address(container));

        // 4. Deploy PendingGuard
        // On testnet we pass address(0) as opener since we use mock containers
        PendingGuard guard = new PendingGuard(address(nft));
        console2.log("PendingGuard:", address(guard));

        // 5. Enable TapeGuard on the mock container (deployer is holder of tokenId 1)
        //    Window: 150 blocks (~1 min testnet), threshold: 1, fallback: StayBlocked
        guard.enable(address(container), 150, 1, PendingGuard.FallbackPolicy.StayBlocked);
        console2.log("TapeGuard enabled on container");

        // 6. Register deployer as a verifier
        address deployer = vm.addr(pk);
        guard.addVerifier(address(container), deployer);
        console2.log("Verifier registered:", deployer);

        vm.stopBroadcast();

        console2.log("\n=== DEPLOYMENT COMPLETE ===");
        console2.log("MockCircuitNFT :", address(nft));
        console2.log("MockContainer  :", address(container));
        console2.log("PendingGuard   :", address(guard));
        console2.log("Verifier       :", deployer);
        console2.log("===========================");
        console2.log("Add to .env:");
        console2.log("PENDING_GUARD=", address(guard));
        console2.log("CONTAINER=", address(container));
        console2.log("MOCK_NFT=", address(nft));
    }
}
