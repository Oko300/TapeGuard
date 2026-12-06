// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IContainerOpener, IContainerAccount, IERC721Owner} from "./interfaces/ITapeOut.sol";

/// @title TapeGuard PendingGuard
/// @notice Optional pending layer for DeWEB SiteRegistry updates on X Layer.
///         Containers opt in. Updates stay pending until a multi-verifier
///         threshold is met or the owner force-publishes / cancels.
/// @dev    Reference implementation for the TapeGuard TAP (hackathon).
///         Does NOT modify the official SiteRegistry. It records intent;
///         after APPROVE the owner or a relayer applies the files.

contract PendingGuard {
    // ─── Types ───────────────────────────────────────────────────────────────

    enum FallbackPolicy { Publish, StayBlocked, AutoCancel }
    enum PendingStatus  { None, Pending, Approved, Rejected, Cancelled, Expired }

    struct Config {
        uint32 windowBlocks;
        uint8  threshold;
        FallbackPolicy fallbackPolicy;
        bool   enabled;
    }

    struct PendingUpdate {
        address container;
        address submitter;
        uint64  submittedAtBlock;
        uint64  windowEndBlock;
        PendingStatus status;
        uint8   approveCount;
        uint8   rejectCount;
        bytes32 contentRoot;
        mapping(address => bool) hasVoted;
    }

    // ─── Immutable TapeOut addresses (X Layer) ───────────────────────────────

    /// @dev From @tapekit/kernel config for chainId 196
    IContainerOpener public immutable opener;

    // ─── Storage ─────────────────────────────────────────────────────────────

    mapping(address => Config) public configs;
    mapping(address => mapping(address => bool)) public allowedVerifiers;
    mapping(uint256 => PendingUpdate) public pendings;
    uint256 public nextPendingId = 1;

    // ─── Events ──────────────────────────────────────────────────────────────

    event Enabled(address indexed container, uint32 windowBlocks, uint8 threshold, FallbackPolicy fallbackPol);
    event VerifierAdded(address indexed container, address indexed verifier);
    event VerifierRemoved(address indexed container, address indexed verifier);
    event UpdateSubmitted(address indexed container, uint256 indexed pendingId, address submitter, uint64 windowEndBlock, bytes32 contentRoot);
    event VerdictSubmitted(uint256 indexed pendingId, address indexed verifier, bool approve, bytes32 reportHash);
    event UpdateResolved(uint256 indexed pendingId, PendingStatus status);
    event ForcePublished(uint256 indexed pendingId, address indexed by);
    event Cancelled(uint256 indexed pendingId, address indexed by);

    // ─── Errors ──────────────────────────────────────────────────────────────

    error NotEnabled();
    error AlreadyEnabled();
    error NotHolder();
    error NotOpenedContainer();
    error NotAllowedVerifier();
    error AlreadyVoted();
    error InvalidStatus();
    error WindowNotExpired();
    error ZeroAddress();

    // ─── Constructor ─────────────────────────────────────────────────────────

    constructor(address _opener) {
        // opener is optional on testnet (pass address(0) to skip opener checks)
        opener = IContainerOpener(_opener);
    }

    // ─── Authority check ─────────────────────────────────────────────────────

    /// @dev A caller is the authority for a container if they currently own
    ///      the circuit NFT that the container is bound to.
    function _isHolder(address container, address caller) internal view returns (bool) {
        try IContainerAccount(container).token() returns (uint256, address tokenContract, uint256 tokenId) {
            try IERC721Owner(tokenContract).ownerOf(tokenId) returns (address owner) {
                return owner == caller;
            } catch {
                return false;
            }
        } catch {
            return false;
        }
    }

    modifier onlyHolder(address container) {
        if (!_isHolder(container, msg.sender)) revert NotHolder();
        _;
    }

    // ─── Configuration ───────────────────────────────────────────────────────

    function enable(
        address container,
        uint32 windowBlocks,
        uint8 threshold,
        FallbackPolicy fallbackPolicy
    ) external onlyHolder(container) {
        Config storage c = configs[container];
        if (c.enabled) revert AlreadyEnabled();
        require(windowBlocks > 0, "window=0");
        require(threshold > 0, "threshold=0");

        c.windowBlocks = windowBlocks;
        c.threshold = threshold;
        c.fallbackPolicy = fallbackPolicy;
        c.enabled = true;

        emit Enabled(container, windowBlocks, threshold, fallbackPolicy);
    }

    function setConfig(
        address container,
        uint32 windowBlocks,
        uint8 threshold,
        FallbackPolicy fallbackPolicy
    ) external onlyHolder(container) {
        Config storage c = configs[container];
        if (!c.enabled) revert NotEnabled();
        require(windowBlocks > 0, "window=0");
        require(threshold > 0, "threshold=0");

        c.windowBlocks = windowBlocks;
        c.threshold = threshold;
        c.fallbackPolicy = fallbackPolicy;

        emit Enabled(container, windowBlocks, threshold, fallbackPolicy);
    }

    function addVerifier(address container, address verifier) external onlyHolder(container) {
        if (verifier == address(0)) revert ZeroAddress();
        allowedVerifiers[container][verifier] = true;
        emit VerifierAdded(container, verifier);
    }

    function removeVerifier(address container, address verifier) external onlyHolder(container) {
        allowedVerifiers[container][verifier] = false;
        emit VerifierRemoved(container, verifier);
    }

    // ─── Submit pending update ───────────────────────────────────────────────

    /// @notice Anyone the holder has authorized (or the holder themselves) can
    ///         submit. For the MVP we allow any address; the holder can later
    ///         restrict this via an operator list if needed.
    function submitUpdate(
        address container,
        bytes32 contentRoot
    ) external returns (uint256 pendingId) {
        Config storage c = configs[container];
        if (!c.enabled) revert NotEnabled();

        pendingId = nextPendingId++;
        PendingUpdate storage p = pendings[pendingId];
        p.container = container;
        p.submitter = msg.sender;
        p.submittedAtBlock = uint64(block.number);
        p.windowEndBlock = uint64(block.number) + c.windowBlocks;
        p.status = PendingStatus.Pending;
        p.contentRoot = contentRoot;

        emit UpdateSubmitted(container, pendingId, msg.sender, p.windowEndBlock, contentRoot);
    }

    // ─── Verdicts ────────────────────────────────────────────────────────────

    function submitVerdict(
        uint256 pendingId,
        bool approve,
        bytes32 reportHash
    ) external {
        PendingUpdate storage p = pendings[pendingId];
        if (p.status != PendingStatus.Pending) revert InvalidStatus();
        if (!allowedVerifiers[p.container][msg.sender]) revert NotAllowedVerifier();
        if (p.hasVoted[msg.sender]) revert AlreadyVoted();

        p.hasVoted[msg.sender] = true;

        if (approve) {
            unchecked { p.approveCount += 1; }
        } else {
            unchecked { p.rejectCount += 1; }
        }

        emit VerdictSubmitted(pendingId, msg.sender, approve, reportHash);

        Config storage c = configs[p.container];
        if (p.approveCount >= c.threshold) {
            p.status = PendingStatus.Approved;
            emit UpdateResolved(pendingId, PendingStatus.Approved);
        } else if (p.rejectCount >= c.threshold) {
            p.status = PendingStatus.Rejected;
            emit UpdateResolved(pendingId, PendingStatus.Rejected);
            // Owner notification is performed off-chain by a watcher that
            // listens for this event and sends a TapeSend message (TAP-10).
        }
    }

    // ─── Owner overrides ─────────────────────────────────────────────────────

    function forcePublish(uint256 pendingId) external {
        PendingUpdate storage p = pendings[pendingId];
        if (!_isHolder(p.container, msg.sender)) revert NotHolder();
        if (p.status != PendingStatus.Pending && p.status != PendingStatus.Rejected) revert InvalidStatus();

        p.status = PendingStatus.Approved;
        emit ForcePublished(pendingId, msg.sender);
        emit UpdateResolved(pendingId, PendingStatus.Approved);
    }

    function cancel(uint256 pendingId) external {
        PendingUpdate storage p = pendings[pendingId];
        if (!_isHolder(p.container, msg.sender)) revert NotHolder();
        if (p.status != PendingStatus.Pending && p.status != PendingStatus.Rejected) revert InvalidStatus();

        p.status = PendingStatus.Cancelled;
        emit Cancelled(pendingId, msg.sender);
        emit UpdateResolved(pendingId, PendingStatus.Cancelled);
    }

    // ─── Window expiry (anyone can call) ─────────────────────────────────────

    function resolveExpired(uint256 pendingId) external {
        PendingUpdate storage p = pendings[pendingId];
        if (p.status != PendingStatus.Pending) revert InvalidStatus();
        if (block.number < p.windowEndBlock) revert WindowNotExpired();

        Config storage c = configs[p.container];
        if (c.fallbackPolicy == FallbackPolicy.Publish) {
            p.status = PendingStatus.Approved;
        } else if (c.fallbackPolicy == FallbackPolicy.AutoCancel) {
            p.status = PendingStatus.Cancelled;
        } else {
            // StayBlocked — leave as Pending; owner must act
            return;
        }
        emit UpdateResolved(pendingId, p.status);
    }

    // ─── Views ───────────────────────────────────────────────────────────────

    function getPending(uint256 pendingId) external view returns (
        address container,
        address submitter,
        uint64 submittedAtBlock,
        uint64 windowEndBlock,
        PendingStatus status,
        uint8 approveCount,
        uint8 rejectCount,
        bytes32 contentRoot
    ) {
        PendingUpdate storage p = pendings[pendingId];
        return (
            p.container,
            p.submitter,
            p.submittedAtBlock,
            p.windowEndBlock,
            p.status,
            p.approveCount,
            p.rejectCount,
            p.contentRoot
        );
    }

    function isHolder(address container, address account) external view returns (bool) {
        return _isHolder(container, account);
    }
}
