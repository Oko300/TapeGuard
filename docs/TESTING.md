# Testing TapeGuard against real X Layer DeWEB

No simulated SiteRegistry. All live steps use chainId **196**, gas **OKB**, and the official addresses from `@tapekit/kernel`.

## Prerequisites

1. A circuit NFT on X Layer whose container is already **opened** (you paid the opener fee).
2. You know:
   - `CONTAINER` — the ERC-6551 container account address
   - That your wallet is the current `ownerOf` the circuit NFT
3. OKB on X Layer for gas (`https://rpc.xlayer.tech`)
4. Node ≥ 18, Foundry (`forge`), and this repo’s dependencies:

```bash
npm install
cd contracts && forge install foundry-rs/forge-std --no-commit
```

## 1. Unit tests (local, no chain)

```bash
cd contracts
forge test -vv
```

These use small mocks only for authority logic. They do **not** replace the live path below.

## 2. Deploy PendingGuard to X Layer

```bash
export PRIVATE_KEY=0x…          # deployer wallet with OKB
cd contracts
forge script script/Deploy.s.sol:Deploy \
  --rpc-url https://rpc.xlayer.tech \
  --broadcast \
  --chain 196
```

Copy the printed `PendingGuard` address → `PENDING_GUARD`.

Constructor argument is the **real** opener:
`0x536add8f30f03b69f6fbf29d425a816a0dc50106`

## 3. Enable TapeGuard on your real container

```bash
export PRIVATE_KEY=0x…          # must be the circuit holder
export PENDING_GUARD=0x…
export CONTAINER=0x…            # your real container
export VERIFIER=0x…             # address that will run the verifier node
export WINDOW_BLOCKS=450        # tune as needed
export THRESHOLD=1              # 1 for solo test; 2+ for multi-verifier
export FALLBACK=stay            # publish | stay | cancel

npm run enable
```

The script calls `isHolder` on-chain first and aborts if the wallet does not own the circuit.

## 4. Submit a pending update

```bash
export CONTENT_ROOT=0x$(openssl rand -hex 32)
npm run submit
```

Note the printed `pendingId`.

Live SiteRegistry content is **unchanged** at this point.

## 5. Run the verifier (real kernel reads)

```bash
export VERIFIER_KEY=0x…         # must match an address you added with enable
export PENDING_GUARD=0x…
export XLAYER_RPC=https://rpc.xlayer.tech
npm run verifier
```

The verifier uses `@tapekit/kernel` against public X Layer nodes, reads the live site for that container, builds a report, and posts `submitVerdict` on-chain.

## 6. Check status

```bash
export PENDING_ID=1
npm run status
```

Expect `Approved` or `Rejected` once the threshold is met.

## 7. REJECT notifications (TapeSend)

```bash
export SENDER_PRIVATE_KEY=0x…
export SENDER_CONTAINER=0x…     # a container you hold, with a published TapeSend key
export SENDER_CIRCUITS=0x…      # processor contract for that circuit
export SENDER_TOKEN_ID=…
npm run notify
```

Publish the TapeSend key once via the official client (tapesend.com / TapeKit apps) if you have not already. The notifier listens for `UpdateResolved(Rejected)` and attempts delivery through the real DeWEB hub at `0xe61A9C7213a6Aa616C246a2B569e555B417b25ee`.

## Real addresses (X Layer)

| Contract        | Address |
|-----------------|---------|
| Factory         | `0x1f09DAeFA827f02CBb40967cc91b259763760761` |
| Opener          | `0x536add8f30f03b69f6fbf29d425a816a0dc50106` |
| SiteRegistry    | `0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6` |
| DomainBinding   | `0x68809fd2fb343aa57d0aeb7f33defe477c9666f9` |
| DeWEB Hub       | `0xe61A9C7213a6Aa616C246a2B569e555B417b25ee` |

Source: `@tapekit/kernel` config and TAP-10 deployments.

## What “success” looks like before the demo video

1. `forge test` green.
2. PendingGuard deployed on X Layer; address recorded.
3. `enable` succeeds for **your** real container.
4. `submit` returns a `pendingId`.
5. Verifier posts a verdict; `status` shows Approved or Rejected.
6. (Optional) REJECT path delivers or clearly encodes a TapeSend payload to the owner container.

Only after those steps do we record the ≤3 minute demo.
