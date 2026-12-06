// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MockContainer
/// @notice A minimal ERC-6551-compatible container for testnet demos.
///         Deployed once per user; control belongs to whoever owns the
///         linked MockCircuitNFT tokenId.
contract MockContainer {
    address public immutable tokenContract;
    uint256 public immutable tokenId;

    constructor(address _tokenContract, uint256 _tokenId) {
        tokenContract = _tokenContract;
        tokenId = _tokenId;
    }

    /// @notice ERC-6551 token() — required by TapeGuard's isHolder check
    function token() external view returns (
        uint256 chainId,
        address _tokenContract,
        uint256 _tokenId
    ) {
        return (block.chainid, tokenContract, tokenId);
    }
}
