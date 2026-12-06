// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal interfaces from official TapeOut contracts on X Layer.
/// Source: TapeKit SPEC.md mainnet constants for chainId 196.

interface IProcessorFactory {
    function isCPU(address) external view returns (bool);
    function cpuAt(uint256 i) external view returns (address);
    function cpuCount() external view returns (uint256);
}

interface IContainerOpener {
    function accountOf(address circuits, uint256 tokenId) external view returns (address);
    function isOpened(address circuits, uint256 tokenId) external view returns (bool);
}

interface IERC721Owner {
    function ownerOf(uint256 tokenId) external view returns (address);
}

/// @dev ERC-6551 account interface used by TapeOut containers
interface IContainerAccount {
    function token() external view returns (uint256 chainId, address tokenContract, uint256 tokenId);
}
