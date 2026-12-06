# TapeGuard — Hackathon Submission Notes

Use this text (or a shortened version) in the official Google Form.

---

## Project Name & One-Line Description

**TapeGuard** — Pending updates + multi-verifier AI scanning for TapeOut DeWEB sites, so a compromised key or sale-time rug cannot poison a live site.

---

## Project Highlights

- Solves a real, already-possible attack: instantaneous SiteRegistry writes after key compromise or during Circuit NFT sales.
- Opt-in only; existing DeWEB sites are completely unaffected.
- Live site never goes offline or shows the pending version until approval or owner force-publish.
- Uses the official stack end-to-end: `@tapekit/kernel` for reading, `@tapekit/send` for owner notifications, X Layer SiteRegistry, circuit container identity.
- Written as a TAP draft so the community can later promote the pending window into the protocol itself.
- Clear commercial path: site owners pay for verifier attention; high-quality verifiers can later form a reputation marketplace.

---

## Target Users & How to Reach Them

Primary users are operators of production DeWEB sites on X Layer (creators, game studios, tool makers) and buyers of Circuit NFTs that carry a live site.

Distribution: TapeGuard dashboard / CLI, tapeout.link listing, official X Layer & TapeOut channels, Demo Day, and organic sharing after the first public “blocked a bad update” story.

---

## Revenue Model

1. Verifier service fees paid by site owners so independent scanners actually run.
2. Premium thresholds / faster windows / dedicated high-reputation verifiers.
3. Later: verifier reputation marketplace with a small protocol fee.
4. Optional post-sale protection windows for Circuit NFT buyers.

Users keep paying because one successful block of a malicious update is worth far more than the ongoing fees; turning the protection off after a real incident feels reckless.

---

## Ecosystem Features Used

- **X Layer DeWEB / SiteRegistry** — all state and verdicts on chainId 196; live files always read from the official registry.
- **@tapekit/kernel** — every verifier node uses the official kernel for multi-node, hash-verified reads.
- **@tapekit/send (TAP-10)** — REJECT and timeout alerts delivered as TapeSend messages to the container owner.
- **Circuit containers** — ownership and identity follow the official TapeOut factory / opener.
- **TAP process** — design published as a draft TAP for future protocol adoption.

---

## Access / Demo

- GitHub repository: (this repo)
- Live demo / dashboard: (to be filled after first X Layer deployment)
- Processor / container used for demo: (to be filled)
- Demo video: (record after end-to-end path works)

---

## What was built during the event

Everything in this repository is new work for the X Layer × TapeOut Accelerate hackathon.
