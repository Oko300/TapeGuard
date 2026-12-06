# TapeGuard

**Pending site updates with multi-verifier AI scanning for TapeOut DeWEB.**

Built for the X Layer × TapeOut Accelerate hackathon.

## Problem

On DeWEB, `SiteRegistry.putFile` / `appendChunk` go live instantly. A compromised TapeKey or a sale-time rug can poison a site before the owner notices.

## Solution

TapeGuard adds an optional **pending window** + **multi-verifier AI scan**:

1. Owner (or operator) submits an update → enters pending state (old site stays live).
2. Registered verifiers pull the pending files, run AI analysis (diff + content + structural + known-bad patterns).
3. Verifiers post signed on-chain verdicts.
4. When the owner-configured threshold is reached → APPROVE (go live) or REJECT (stay blocked).
5. Owner is notified via TapeSend and can always force-publish or cancel.

## Repo layout

```
├── TAP-draft-tapeguard.md   # Protocol proposal (submit to TapeOutProtocol/TAPs)
├── contracts/               # Solidity (Foundry) – PendingGuard + VerifierRegistry
├── verifier/                # Off-chain AI verifier node (TypeScript)
├── sdk/                     # Thin client helpers (uses @tapekit/kernel + @tapekit/send)
├── docs/                    # Architecture notes
└── scripts/                 # Deploy & demo helpers
```

## Status

Scaffold in progress. See `TAP-draft-tapeguard.md` for the full specification.

## License

MIT (code) / CC0 (TAP text)
