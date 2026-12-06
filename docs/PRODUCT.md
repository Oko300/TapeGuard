# TapeGuard — Product Specification

**One-liner for submission form**  
TapeGuard is a pending-update and multi-verifier AI security layer for TapeOut DeWEB sites. Site owners opt in so that every change is scanned by independent AI verifiers before it can go live, protecting users from key-compromise and sale-time rugs while keeping the live site uninterrupted.

---

## 1. The Problem (real user pain)

On DeWEB a site is stored in SiteRegistry under a circuit container.  
`putFile` / `appendChunk` become live **immediately**.

Two high-impact failure modes already exist:

1. **Temporary write access is compromised**  
   An owner (or operator) gives a TapeKey / temporary permission for a design change. If that key is stolen, the attacker can replace the entire frontend in one transaction. Users who open the site seconds later see the malicious version.

2. **Sale-time rug**  
   When a Circuit NFT is sold, the seller still controls the container until the transfer finalises. A malicious seller can push a poisoned update in the last blocks. The buyer inherits a front-end that drains wallets or phishes users.

There is currently **no protocol-level pending window, no multi-party review, and no automatic owner notification**. Owners who are offline or non-technical have no safety net.

---

## 2. The Product

TapeGuard is an **opt-in security layer** that sits in front of SiteRegistry writes.

### Core flow

```
Owner enables TapeGuard on a container
        ↓
Editor submits an update (content root + file list)
        ↓
Update enters PENDING state  →  live site stays the previous version
        ↓
Registered independent verifiers are notified
        ↓
Each verifier:
  • reads live site via @tapekit/kernel
  • fetches pending payload
  • runs AI + heuristic scan (diff, structural change, known-bad patterns, wallet-drainer heuristics)
  • posts a signed on-chain verdict (approve | reject + report hash)
        ↓
When owner-configured threshold is reached:
  • APPROVE  → update is applied (or marked ready for owner/relayer to apply)
  • REJECT   → pending is frozen; owner is notified via TapeSend
        ↓
Owner always retains force-publish and cancel overrides
```

### Key properties

- **Opt-in only** — existing sites are untouched.
- **Live site never breaks** — users keep seeing the last approved version until approval or force-publish.
- **AI stays off-chain** — only the verdict signature and report hash are on-chain (gas-efficient, model-agnostic).
- **Multi-verifier** — threshold (e.g. 2-of-3) removes single-point failure / censorship.
- **Owner is never locked out** — force-publish and cancel always work.
- **Notifications use official TapeSend** (TAP-10) so the owner is reached even if offline.

---

## 3. Target Users

| Segment | Why they care | Primary job-to-be-done |
|---------|---------------|------------------------|
| **DeWEB site operators** (creators, game studios, tool makers) who already hold a container | Their site can be poisoned by a stolen key or a bad sale | “I want every change scanned before it goes live without me having to watch the chain 24/7” |
| **Buyers of Circuit NFTs that carry a live site** | They inherit whatever is on the site at transfer time | “I want to know the site I just bought is clean” |
| **Teams that temporarily hand write access to designers / contractors** | Temporary keys are a real attack surface | “I want a safety net when I give someone else write rights” |
| **Security-conscious communities** that run public tools or funding pages on DeWEB | Reputation and user funds are at stake | “I want independent eyes on every update” |

Primary persona for v1: **the individual or small team that already has a production DeWEB site on X Layer and has felt (or fears) the key-compromise or sale risk.**

---

## 4. How users reach us / distribution

1. **Direct integration** — owners enable TapeGuard from a small DeWEB dashboard or CLI we ship.
2. **Ecosystem discovery** — listed on tapeout.link, mentioned in TapeOut / X Layer channels, demoed at Demo Day.
3. **Verifier marketplace (later)** — people who run high-quality AI verifiers can be discovered and hired by site owners.
4. **Word of mouth after the first public “caught a bad update” story.**

No paid acquisition needed for the first 50–100 sites; the hackathon and official channels are the distribution channel.

---

## 5. Revenue model (why users pay and keep using)

| Stream | Who pays | Why they keep paying |
|--------|----------|----------------------|
| **Verifier service fee** | Site owner | They pay a small fee (or stake) so that independent verifiers actually run the scan. Without payment the network of verifiers has no incentive. |
| **Premium threshold / SLA** | High-value sites | Faster window, higher threshold, dedicated high-reputation verifiers. |
| **Verifier reputation marketplace (later)** | Owners who want the best scanners | Top verifiers can charge a premium; TapeGuard takes a small protocol cut. |
| **Optional force-publish insurance / escrow (later)** | Buyers of sites | A buyer can require the seller to leave the site under TapeGuard for N days after transfer. |

**Why users keep using it**  
Once a site has had one real “REJECT that would have been a disaster” event, turning TapeGuard off feels reckless. The cost of a single successful attack (lost users, lost funds, lost reputation) is far higher than the ongoing verifier fees. The product therefore has natural retention after the first successful block.

For the hackathon we can ship the free / self-run verifier path first and document the paid path as the commercial model.

---

## 6. Ecosystem integration (what judges look for)

| Official capability | How TapeGuard uses it |
|---------------------|-----------------------|
| **X Layer DeWEB / SiteRegistry** | All pending state and verdicts live on X Layer (chainId 196). Live site is always read from the official SiteRegistry. |
| **@tapekit/kernel** | Every verifier node uses the official kernel to resolve containers, read files, and verify SHA-256 against multiple nodes. |
| **@tapekit/send (TAP-10)** | REJECT and timeout notifications are delivered as TapeSend messages to the container owner. |
| **Circuit containers** | TapeGuard is bound to the same container identity that owns the site. Ownership checks follow the official TapeOut factory / opener. |
| **TAP process** | The design is written as a TAP draft so the community can later make the pending window a first-class protocol feature. |

We deliberately do **not** invent a parallel file store or a parallel messaging system. Everything is additive on top of the official stack.

---

## 7. User journeys (MVP)

### Journey A — Owner enables protection
1. Owner opens the TapeGuard dashboard (or CLI).
2. Connects wallet that holds the circuit.
3. Selects the container, sets window (e.g. 15–30 min), threshold (e.g. 2), fallback policy, and adds 2–3 verifier addresses.
4. Confirms `enable` transaction on X Layer.
5. Dashboard shows “TapeGuard active”.

### Journey B — Safe update
1. Designer finishes a new version of the site.
2. Owner (or operator) submits the update through TapeGuard (content root + file list).
3. Live site is unchanged; users still see the old version.
4. Verifiers receive the event, scan, and post verdicts.
5. Threshold of APPROVE is reached → update is marked ready.
6. Owner (or automated relayer) applies the files to SiteRegistry.
7. New version is now live.

### Journey C — Attack blocked
1. Compromised key submits a malicious update.
2. Verifiers flag wallet-drainer patterns / sudden structural change / known-bad addresses.
3. Threshold of REJECT is reached.
4. Owner receives a TapeSend message with the report hash and summary.
5. Owner can inspect the report, cancel, or force-publish if it was a false positive.
6. Live site was never poisoned.

### Journey D — Sale safety (future)
1. Seller and buyer agree that the site stays under TapeGuard for 7 days after transfer.
2. Buyer can refuse to finalise if a REJECT appears in that window.

---

## 8. Success metrics for the hackathon

- Working PendingGuard contract on X Layer.
- At least one verifier node that uses `@tapekit/kernel` and posts real verdicts.
- End-to-end demo: submit → scan → approve / reject → owner notification.
- Public TAP draft + clear PRODUCT.md (this document).
- Demo video ≤ 3 min that walks through Journeys B and C.

---

## 9. What we are explicitly *not* doing in v1

- Replacing SiteRegistry.
- Making AI consensus on-chain (too expensive and model-locked).
- Forcing every site to use TapeGuard.
- Building a full general-purpose AI security product for every chain.

We solve one concrete, high-value problem inside the official TapeOut stack on X Layer.
