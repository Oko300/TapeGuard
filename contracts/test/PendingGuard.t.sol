// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PendingGuard} from "../src/PendingGuard.sol";

/// @dev Unit-test mocks only. Live path uses real X Layer containers.
contract MockContainer {
    address public tokenContract;
    uint256 public tokenId;

    constructor(address _token, uint256 _id) {
        tokenContract = _token;
        tokenId = _id;
    }

    function token() external view returns (uint256, address, uint256) {
        return (196, tokenContract, tokenId);
    }
}

contract MockERC721 {
    mapping(uint256 => address) public owners;

    function setOwner(uint256 id, address o) external {
        owners[id] = o;
    }

    function ownerOf(uint256 id) external view returns (address) {
        address o = owners[id];
        require(o != address(0), "no token");
        return o;
    }
}

contract PendingGuardTest is Test {
    PendingGuard guard;
    MockERC721 nft;
    MockContainer container;

    address holder = address(0xA11CE);
    address other = address(0xB0B);
    address verifier1 = address(0x1111111111111111111111111111111111111111);
    address verifier2 = address(0x2222222222222222222222222222222222222222);

    // Real X Layer opener (constructor arg only; authority uses container.token())
    address constant OPENER = 0x536adD8F30f03b69f6fbF29d425A816A0dC50106;

    function setUp() public {
        guard = new PendingGuard(OPENER);
        nft = new MockERC721();
        nft.setOwner(1, holder);
        container = new MockContainer(address(nft), 1);
    }

    function test_onlyHolderCanEnable() public {
        vm.prank(other);
        vm.expectRevert(PendingGuard.NotHolder.selector);
        guard.enable(address(container), 100, 2, PendingGuard.FallbackPolicy.StayBlocked);

        vm.prank(holder);
        guard.enable(address(container), 100, 2, PendingGuard.FallbackPolicy.StayBlocked);

        (,,, bool enabled) = guard.configs(address(container));
        assertTrue(enabled);
    }

    function test_submitAndThresholdApprove() public {
        vm.prank(holder);
        guard.enable(address(container), 100, 2, PendingGuard.FallbackPolicy.StayBlocked);

        vm.prank(holder);
        guard.addVerifier(address(container), verifier1);
        vm.prank(holder);
        guard.addVerifier(address(container), verifier2);

        uint256 id = guard.submitUpdate(address(container), bytes32(uint256(0xC0FFEE)));

        vm.prank(verifier1);
        guard.submitVerdict(id, true, bytes32(uint256(1)));

        (,,,, PendingGuard.PendingStatus status,,,) = guard.getPending(id);
        assertEq(uint8(status), uint8(PendingGuard.PendingStatus.Pending));

        vm.prank(verifier2);
        guard.submitVerdict(id, true, bytes32(uint256(2)));

        (,,,, status,,,) = guard.getPending(id);
        assertEq(uint8(status), uint8(PendingGuard.PendingStatus.Approved));
    }

    function test_rejectPath() public {
        vm.prank(holder);
        guard.enable(address(container), 100, 1, PendingGuard.FallbackPolicy.StayBlocked);
        vm.prank(holder);
        guard.addVerifier(address(container), verifier1);

        uint256 id = guard.submitUpdate(address(container), bytes32(uint256(0xBAD)));

        vm.prank(verifier1);
        guard.submitVerdict(id, false, bytes32(uint256(99)));

        (,,,, PendingGuard.PendingStatus status,,,) = guard.getPending(id);
        assertEq(uint8(status), uint8(PendingGuard.PendingStatus.Rejected));
    }

    function test_forcePublishByHolder() public {
        vm.prank(holder);
        guard.enable(address(container), 100, 2, PendingGuard.FallbackPolicy.StayBlocked);

        uint256 id = guard.submitUpdate(address(container), bytes32(uint256(0x1)));

        vm.prank(holder);
        guard.forcePublish(id);

        (,,,, PendingGuard.PendingStatus status,,,) = guard.getPending(id);
        assertEq(uint8(status), uint8(PendingGuard.PendingStatus.Approved));
    }

    function test_nonHolderCannotForcePublish() public {
        vm.prank(holder);
        guard.enable(address(container), 100, 2, PendingGuard.FallbackPolicy.StayBlocked);

        uint256 id = guard.submitUpdate(address(container), bytes32(uint256(0x1)));

        vm.prank(other);
        vm.expectRevert(PendingGuard.NotHolder.selector);
        guard.forcePublish(id);
    }

    function test_resolveExpired_autoCancel() public {
        vm.prank(holder);
        guard.enable(address(container), 10, 2, PendingGuard.FallbackPolicy.AutoCancel);

        uint256 id = guard.submitUpdate(address(container), bytes32(uint256(0x2)));

        vm.roll(block.number + 11);
        guard.resolveExpired(id);

        (,,,, PendingGuard.PendingStatus status,,,) = guard.getPending(id);
        assertEq(uint8(status), uint8(PendingGuard.PendingStatus.Cancelled));
    }
}
