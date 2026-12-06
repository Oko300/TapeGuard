#!/usr/bin/env npx tsx
/**
 * Enable TapeGuard on a real X Layer container you hold.
 *
 * Required env:
 *   PRIVATE_KEY     – holder of the circuit NFT bound to the container
 *   PENDING_GUARD   – deployed PendingGuard address on X Layer
 *   CONTAINER       – container account address (ERC-6551)
 *
 * Optional:
 *   WINDOW_BLOCKS   – default 450 (~3 min on ~0.4s blocks; raise for production)
 *   THRESHOLD       – default 1 for solo testing, 2+ for multi-verifier
 *   FALLBACK        – publish | stay | cancel  (default stay)
 *   VERIFIER        – comma-separated verifier addresses to whitelist
 *
 * Example:
 *   PRIVATE_KEY=0x… PENDING_GUARD=0x… CONTAINER=0x… VERIFIER=0xYourVerifier npx tsx scripts/enable.ts
 */

import { FallbackPolicy, getGuard, getWallet, requireEnv } from "./lib/shared.js";

async function main() {
  const container = requireEnv("CONTAINER");
  const windowBlocks = Number(process.env.WINDOW_BLOCKS ?? "450");
  const threshold = Number(process.env.THRESHOLD ?? "1");
  const fallbackName = (process.env.FALLBACK ?? "stay").toLowerCase();
  const fallback =
    fallbackName === "publish"
      ? FallbackPolicy.Publish
      : fallbackName === "cancel"
        ? FallbackPolicy.AutoCancel
        : FallbackPolicy.StayBlocked;

  const wallet = getWallet();
  const guard = getGuard();

  console.log("X Layer TapeGuard enable");
  console.log("  wallet   ", wallet.address);
  console.log("  container", container);
  console.log("  window   ", windowBlocks, "blocks");
  console.log("  threshold", threshold);
  console.log("  fallback ", fallbackName);

  // Confirm holder on-chain before spending gas
  const isHolder = await guard.isHolder(container, wallet.address);
  if (!isHolder) {
    console.error("This wallet is not the current holder of the circuit for that container.");
    process.exit(1);
  }

  const tx = await guard.enable(container, windowBlocks, threshold, fallback);
  console.log("  enable tx", tx.hash);
  await tx.wait();
  console.log("  enabled");

  const verifiers = (process.env.VERIFIER ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const v of verifiers) {
    const vtx = await guard.addVerifier(container, v);
    console.log("  addVerifier", v, vtx.hash);
    await vtx.wait();
  }

  const cfg = await guard.configs(container);
  console.log("config:", {
    windowBlocks: Number(cfg[0]),
    threshold: Number(cfg[1]),
    fallback: Number(cfg[2]),
    enabled: cfg[3],
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
