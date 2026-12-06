// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MockCircuitNFT
/// @notice A minimal ERC-721 for testing TapeGuard without a real TapeOut processor.
///         Anyone can mint a token to themselves for demo/testnet use.
contract MockCircuitNFT {
    mapping(uint256 => address) private _owners;
    uint256 public nextId = 1;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);

    function mint() external returns (uint256 tokenId) {
        tokenId = nextId++;
        _owners[tokenId] = msg.sender;
        emit Transfer(address(0), msg.sender, tokenId);
    }

    function ownerOf(uint256 tokenId) external view returns (address) {
        address owner = _owners[tokenId];
        require(owner != address(0), "token does not exist");
        return owner;
    }

    function name() external pure returns (string memory) { return "TapeGuard Demo Circuit"; }
    function symbol() external pure returns (string memory) { return "TGDC"; }
}
