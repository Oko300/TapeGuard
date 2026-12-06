# 🛡 TapeGuard

> **AI-powered security layer for TapeOut DeWEB — blocks malicious site updates before they go live.**

Built for the **X Layer × TapeOut Accelerate Hackathon** · [Live Demo](https://tapeguard-1.onrender.com) · [Contract on X Layer Testnet](https://www.oklink.com/xlayer-test/address/0x35E7Baf44c256C8D8a922Df6831A4513146264E5)

---

## The Problem

On TapeOut DeWEB, every site update goes live **instantly** the moment a transaction lands. There is no review window, no warning, and no safety net.

This creates two attacks that are possible right now:

**Attack 1 — Compromised write key.**
An owner hands a contractor temporary write access via TapeKey. The key gets stolen. The attacker replaces the entire frontend in one transaction. Users who open the site 10 seconds later see a wallet drainer. The owner finds out from Twitter.

**Attack 2 — Sale-time rug.**
A Circuit NFT is listed for sale. The seller still controls the container until transfer finalises. In the last few blocks before the sale closes, the seller pushes a poisoned frontend. The buyer receives the NFT and inherits a site that drains visitors' wallets. Everything looked clean during due diligence.

There is currently **no protocol-level pending window, no automated scanning, and no on-chain owner notification** in DeWEB. Owners who are offline, non-technical, or simply asleep have no protection.

---

## The Solution

TapeGuard adds an **opt-in security layer** on top of SiteRegistry. When enabled on a container, every site update must pass an AI scan before it can go live. The old site stays live and untouched until the update is approved.

```
Owner submits update
        ↓
Update enters PENDING state  →  old site stays live for all visitors
        ↓
Verifier node detects the event on-chain
        ↓
AI scanner runs:
  • Structural diff vs live site (detects full-site replacement)
  • Pattern detection (wallet drainers, setApprovalForAll, eval(), obfuscation)
  • Known bad address check
  • Gemini AI deep analysis of JS/HTML content
        ↓
Verifier posts signed verdict on-chain (approve | reject + report hash)
        ↓
APPROVE → update goes live
REJECT  → update blocked + owner notified via TapeSend
        ↓
Owner always retains force-publish and cancel override
```

---

## Why This Fits DeWEB Specifically

| Property | Why TapeGuard needs it |
|---|---|
| Frontend + contracts share the same trust root | TapeGuard's verdict contract and the site it protects are both on-chain — the policy is enforced at the same layer as the content |
| Ownership is an NFT | TapeGuard's `isHolder` check follows the official ERC-6551 container ownership — no separate auth system |
| Hash verification is already client-side | The old site keeps serving while the new one is pending — no CDN or server coordination needed |
| TapeSend (TAP-10) exists | REJECT notifications reach the owner's wallet via the official messaging layer |
| Multi-node verification | Every file read by the verifier node goes through the same multi-node SHA-256 check as TapeKit |

A hosted site or bare IPFS CID cannot offer any of this. The pending window, the ownership check, and the on-chain verdict are only possible because DeWEB is verifiable and ownership-aware by design.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   X Layer Testnet                   │
│                                                     │
│  PendingGuard.sol                                   │
│  ├── GuardConfig per container                      │
│  │   (window blocks, threshold, fallback policy)   │
│  ├── Pending update queue                           │
│  ├── Verifier registry (allowedVerifiers)           │
│  └── Verdict acceptance + TapeSend notification     │
│                                                     │
│  MockCircuitNFT.sol  ←  ERC-721 Circuit NFT         │
│  MockContainer.sol   ←  ERC-6551 bound account      │
│  SiteRegistry        ←  Official TapeOut contract   │
└─────────────────────────────────────────────────────┘
          ↑ watches events          ↓ posts verdict
┌─────────────────────────────────────────────────────┐
│              Verifier Node (Node.js / Render)       │
│                                                     │
│  index.ts      ← polls getLogs every 8s             │
│  scanner.ts    ← Gemini 1.5 Flash AI analysis       │
│  patterns.ts   ← drainer / obfuscation heuristics   │
│  diff.ts       ← structural change scoring          │
└─────────────────────────────────────────────────────┘
          ↑ user interacts
┌─────────────────────────────────────────────────────┐
│           Frontend Dashboard (React / Vite)         │
│                                                     │
│  Connect wallet → Submit update → Live verdict panel│
│  Auto-polls every 5s → shows AI verdict in real time│
└─────────────────────────────────────────────────────┘
```

---

## Deployed Contracts — X Layer Testnet (Chain 1952)

| Contract | Address |
|---|---|
| PendingGuard | [`0x35E7Baf44c256C8D8a922Df6831A4513146264E5`](https://www.oklink.com/xlayer-test/address/0x35E7Baf44c256C8D8a922Df6831A4513146264E5) |
| MockContainer | [`0x182bB0CC0DA4c6EA2198a339658D31Cbb846D613`](https://www.oklink.com/xlayer-test/address/0x182bB0CC0DA4c6EA2198a339658D31Cbb846D613) |
| MockCircuitNFT | [`0x91f417972D51E5072CDE89789BaF7ce23470dE19`](https://www.oklink.com/xlayer-test/address/0x91f417972D51E5072CDE89789BaF7ce23470dE19) |

---

## Live Services

| Service | URL |
|---|---|
| Frontend Dashboard | https://tapeguard-1.onrender.com |
| Verifier Node (health) | https://tapeguard.onrender.com |

---

## Test It Live (60 seconds)

1. Open https://tapeguard-1.onrender.com
2. Connect MetaMask — switch to **X Layer Testnet** (chain 1952, RPC: `https://testrpc.xlayer.tech`)
3. Click **Submit Update** → approve the MetaMask transaction
4. Watch the **AI Verifier Scanning** panel — it auto-polls every 5 seconds
5. Within 30–60 seconds the verdict appears on-chain: **Approved** or **Rejected**
6. Click **Check Update** and enter the Pending ID to see full details

---

## Repo Layout

```
├── TAP-draft-tapeguard.md      # Formal TAP proposal for TapeOutProtocol/TAPs
├── contracts/
│   ├── src/
│   │   ├── PendingGuard.sol    # Core contract — pending queue + verdict engine
│   │   ├── MockCircuitNFT.sol  # ERC-721 for testnet demos
│   │   ├── MockContainer.sol   # ERC-6551 container for testnet demos
│   │   └── interfaces/
│   │       └── ITapeOut.sol    # Interfaces for official TapeOut contracts
│   ├── test/
│   │   └── PendingGuard.t.sol  # 6 Foundry tests — all passing
│   └── script/
│       ├── Deploy.s.sol        # Production deploy
│       └── DeployDemo.s.sol    # Testnet demo deploy (runs all 6 txs)
├── verifier/
│   └── src/
│       ├── index.ts            # Verifier node — polls chain + posts verdicts
│       ├── scanner.ts          # Gemini AI scanner with multi-key rotation
│       ├── patterns.ts         # Drainer / phishing / obfuscation heuristics
│       └── diff.ts             # Structural change scoring
├── frontend/
│   └── src/
│       ├── App.tsx             # Dashboard — submit, check, enable, live verdict panel
│       ├── components/         # PendingCard, EnableForm, LookupForm
│       ├── hooks/              # useWallet, usePendingGuard
│       └── lib/contracts.ts    # ABI + deployed addresses
├── scripts/                    # CLI helpers — enable, submit, status, notify-reject
└── docs/
    ├── PRODUCT.md              # Full product spec + user journeys
    ├── SUBMISSION.md           # Hackathon submission answers
    └── TESTING.md              # Manual test guide
```

---

## Contract Tests

```
Ran 6 tests for test/PendingGuard.t.sol:PendingGuardTest
[PASS] test_forcePublishByHolder()
[PASS] test_nonHolderCannotForcePublish()
[PASS] test_onlyHolderCanEnable()
[PASS] test_rejectPath()
[PASS] test_resolveExpired_autoCancel()
[PASS] test_submitAndThresholdApprove()

Suite result: ok. 6 passed; 0 failed
```

---

## What Was Not Done (Intentionally)

- We do not replace SiteRegistry — TapeGuard is additive
- AI consensus is not on-chain — only the signed verdict hash is (gas-efficient, model-agnostic)
- TapeGuard is fully opt-in — existing sites are untouched
- No new file store, no parallel messaging system — everything runs on the official TapeOut stack

---

## TAP Proposal

TapeGuard is written as a formal TAP draft (`TAP-draft-tapeguard.md`) ready to submit to [TapeOutProtocol/TAPs](https://github.com/TapeOutProtocol/TAPs). The goal is to make the pending window a first-class protocol feature so that future versions of TapeKit can surface it natively to all site owners.

---

## License

MIT (code) · CC0 (TAP text)

---

## ⚠️ MetaMask Security Warning — Read Before Testing

When you open the live demo, MetaMask may show a **"Malicious site"** warning. This is a **false positive** caused by MetaMask's automated phishing detection flagging newly registered deployment domains (`.onrender.com` and some `.vercel.app` subdomains that have no prior transaction history).

**TapeGuard does not request any token approvals, signatures, or access to your existing assets.** The only transaction it asks for is a call to `submitUpdate()` on our deployed testnet contract, which writes a `bytes32` content root on-chain and costs a fraction of a cent in testnet OKB.

You can verify this yourself:
- Contract source: [`contracts/src/PendingGuard.sol`](contracts/src/PendingGuard.sol)
- Deployed and verified: [OKLink Explorer](https://www.oklink.com/xlayer-test/address/0x35E7Baf44c256C8D8a922Df6831A4513146264E5)
- All transactions are on **X Layer Testnet** — no real funds are involved

To proceed past the MetaMask warning: check **"I have acknowledged the risk and still want to proceed"** then click **Got it**. We have submitted the domain to [MetaMask's allowlist](https://github.com/MetaMask/eth-phishing-detect) to have the false positive removed.
