#!/usr/bin/env npx tsx
/**
 * Read pending status from PendingGuard on X Layer.
 * Env: PENDING_GUARD, PENDING_ID
 */

import { getGuardReadOnly, requireEnv } from "./lib/shared.js";

const STATUS = ["None", "Pending", "Approved", "Rejected", "Cancelled", "Expired"] as const;

async function main() {
  const id = BigInt(requireEnv("PENDING_ID"));
  const guard = getGuardReadOnly();
  const p = await guard.getPending(id);
  console.log({
    pendingId: id.toString(),
    container: p[0],
    submitter: p[1],
    submittedAtBlock: p[2].toString(),
    windowEndBlock: p[3].toString(),
    status: STATUS[Number(p[4])] ?? p[4],
    approveCount: Number(p[5]),
    rejectCount: Number(p[6]),
    contentRoot: p[7],
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
