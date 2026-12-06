#!/usr/bin/env npx tsx
/**
 * Submit a pending update for a TapeGuard-enabled container.
 *
 * Required env:
 *   PRIVATE_KEY, PENDING_GUARD, CONTAINER, CONTENT_ROOT (bytes32)
 */

import { getGuard, requireEnv } from "./lib/shared.js";

async function main() {
  const container = requireEnv("CONTAINER");
  const contentRoot = requireEnv("CONTENT_ROOT");

  if (!/^0x[0-9a-fA-F]{64}$/.test(contentRoot)) {
    console.error("CONTENT_ROOT must be bytes32 (0x + 64 hex chars)");
    process.exit(1);
  }

  const guard = getGuard();
  console.log("Submitting pending update");
  console.log("  container   ", container);
  console.log("  contentRoot ", contentRoot);

  const tx = await guard.submitUpdate(container, contentRoot);
  console.log("  tx", tx.hash);
  const receipt = await tx.wait();

  const iface = guard.interface;
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === "UpdateSubmitted") {
        console.log("  pendingId  ", parsed.args.pendingId.toString());
        console.log("  windowEnd  ", parsed.args.windowEndBlock.toString());
      }
    } catch {
      /* ignore */
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
