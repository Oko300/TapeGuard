// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Canonical X Layer addresses used by TapeGuard.
/// Source: TapeKit SPEC.md mainnet constants (chainId 196) and TAP-10 Deployments.
library XLayer {
    uint256 constant CHAIN_ID = 196;

    // TapeOut core
    address constant FACTORY = 0x1f09DAeFA827f02CBb40967cc91b259763760761;
    address constant OPENER  = 0x536adD8F30f03b69f6fbF29d425A816A0dC50106;

    // DeWEB
    address constant SITE_REGISTRY = 0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6;
    address constant DOMAIN_BINDING = 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9;

    // Messaging hub (same address on every chain)
    address constant DEWEB_HUB = 0xe61A9C7213a6Aa616C246a2B569e555B417b25ee;
}
