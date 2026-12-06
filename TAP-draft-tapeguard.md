---
tap: TBD
title: TapeGuard — Pending Site Updates with Multi-Verifier AI Scanning
description: Optional pending window and threshold-signed AI verdicts for DeWEB SiteRegistry updates, keeping the live site safe until review completes.
author: TapeGuard team (hackathon)
discussions-to: TBD
status: Draft
type: Standards
created: 2026-11-27
updated: 2026-11-27
license: CC0-1.0
---

# TAP-TBD: TapeGuard — Pending Site Updates with Multi-Verifier AI Scanning

## Summary

This TAP defines an optional pending layer for DeWEB site updates. When a container opts in, writes to SiteRegistry enter a pending state for a configurable window. Independent off-chain verifiers scan the pending files with AI and post cryptographically signed verdicts on-chain. When an owner-configured threshold of matching verdicts is reached the update is either applied or rejected. The owner retains a permanent force-publish / cancel override and is notified via TapeSend (TAP-10).

## Abstract

DeWEB sites are stored in SiteRegistry under a circuit container. Today every `putFile` / `appendChunk` / `removeFile` becomes live immediately. This creates two high-impact risks:

1. Temporary write access (TapeKey) is compromised → attacker swaps the entire site.
2. During a Circuit NFT sale the seller pushes a malicious update in the final seconds → buyer inherits a poisoned frontend.

TapeGuard introduces:

- A **PendingGuard** contract (or extension pattern) that containers can opt into.
- A **VerifierRegistry** of public keys that may submit verdicts.
- Owner-configurable threshold (e.g. 2-of-3) and fallback policy (permissive / strict / auto-cancel).
- Signed verdicts containing only `approve|reject` + report hash; the full AI report lives off-chain (IPFS or equivalent).
- Automatic TapeSend notification to the container owner on reject or timeout.

The AI model itself stays completely off-chain. The contract only verifies signatures from registered verifiers and counts them against the threshold. Anyone can run a verifier node.

## Motivation

Instant publication is excellent for developer velocity but dangerous for production sites that hold user funds or reputation. A passive time-lock alone is insufficient if the owner is offline or non-technical. An active, multi-party, auditable scan during the pending window raises the cost of attack while preserving the trustless nature of DeWEB.

## Specification

### 1. Opt-in

A container holder calls `PendingGuard.enable(container, config)` where `config` contains:

- `windowBlocks` (minimum recommended ≈ 15 minutes worth of blocks on the target chain)
- `threshold` (uint8, number of matching verdicts required)
- `fallback` (enum: `Publish`, `StayBlocked`, `AutoCancel`)
- `verifierSet` (list of verifier addresses or a merkle root of allowed verifiers)

Only the current holder of the circuit NFT (or an authorized operator) may enable or change the config.

### 2. Submitting an update

Instead of calling SiteRegistry directly, the editor calls:

```solidity
function submitUpdate(
    address container,
    bytes32 updateId,          // client-generated or hash of the pending payload
    string[] paths,
    bytes32[] contentHashes,   // SHA-256 of each full file
    bytes32 reportPlaceholder  // reserved
) external returns (uint256 pendingId);
```

The PendingGuard records the pending set and emits `UpdatePending(container, pendingId, windowEnd)`.
The live SiteRegistry is **not** modified. Readers continue to see the previous version.

### 3. Verifier verdict

A registered verifier calls:

```solidity
function submitVerdict(
    uint256 pendingId,
    bool approve,
    bytes32 reportHash,        // keccak256 of the off-chain scan report
    bytes signature            // EIP-712 or personal_sign over the verdict payload
) external;
```

The contract recovers the signer, checks it against the container’s allowed verifier set, and increments the approve or reject counter. When either counter reaches `threshold` the corresponding action is taken:

- APPROVE → PendingGuard applies the files to SiteRegistry (or signals the client to do so) and clears the pending state.
- REJECT → pending state is frozen; only owner force-publish or a new submission can proceed.

### 4. Owner override

```solidity
function forcePublish(uint256 pendingId) external;   // only holder
function cancel(uint256 pendingId) external;         // only holder
```

Always available, regardless of verdicts.

### 5. Notifications

On REJECT or on window expiry under `StayBlocked` / `AutoCancel`, the PendingGuard (or a trusted relayer) sends a TapeSend message (TAP-10) to the container endpoint with a structured payload describing the pendingId, verdict summary and reportHash.

### 6. Fallback behaviour

If the window ends with insufficient verdicts:

- `Publish` → apply the update.
- `StayBlocked` → keep pending until a verdict arrives or owner acts.
- `AutoCancel` → discard the pending update.

### 7. Scan inputs (normative for verifiers that claim compliance)

A compliant verifier MUST examine at least:

- Diff of every changed path against the currently live SiteRegistry state.
- Full content of every new or changed file (HTML, JS, WASM, CSS, etc.).
- Embedded addresses, URLs and known-bad contract / domain lists.
- Structural change score (how different the site tree is from the last approved version).
- Basic call-graph / data-flow heuristics for wallet-drainer and auto-sign patterns.

The full report is stored off-chain; only its hash is recorded on-chain.

## Rationale

- Keeping the AI off-chain preserves gas cost and model flexibility.
- Multi-verifier threshold removes single-point-of-failure / censorship risk.
- Owner override guarantees the system can never permanently brick a site.
- Re-using TapeSend avoids inventing a new messaging path.
- Opt-in design means existing sites continue to work unchanged.

## Backward Compatibility

Purely additive. Containers that never call `enable` behave exactly as today. Existing SiteRegistry, TapeKit kernels and TapeSend clients require no changes.

## Security Considerations

- Verifier key compromise: threshold + owner override mitigate.
- Malicious majority of verifiers: owner can still force-publish or change the verifier set.
- False positives: owner override + ability to re-submit a cleaned version.
- Report-hash collision: use keccak256; collision resistance is assumed.
- Front-running the pending window: the live site stays the old version until explicit approval or force-publish.

## Reference Implementation

See the companion repository (this hackathon submission) for:

- Foundry contracts implementing PendingGuard + VerifierRegistry.
- TypeScript verifier node that uses `@tapekit/kernel` to read live + pending files and posts verdicts.
- Minimal SDK helpers.

## Copyright

Copyright and related rights waived via CC0.
