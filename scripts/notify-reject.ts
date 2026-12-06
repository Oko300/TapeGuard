#!/usr/bin/env npx tsx
/**
 * TapeGuard REJECT notifier
 *
 * Listens for UpdateResolved(Rejected) on the real PendingGuard (X Layer)
 * and attempts TapeSend via the official TapeKit send module.
 *
 * Env:
 *   PENDING_GUARD, SENDER_PRIVATE_KEY, SENDER_CONTAINER,
 *   SENDER_CIRCUITS, SENDER_TOKEN_ID
 */

import { ethers } from "ethers";
import { getGuardReadOnly, requireEnv, XLAYER } from "./lib/shared.js";

async function loadSend() {
  // Monorepo path — @tapekit/send is not on npm yet
  return import("tapekit/send/module/src/index.js");
}

const STATUS_REJECTED = 3;

async function main() {
  const guard = getGuardReadOnly();
  const senderKey = requireEnv("SENDER_PRIVATE_KEY");
  const senderContainer = requireEnv("SENDER_CONTAINER");
  const circuits = requireEnv("SENDER_CIRCUITS");
  const tokenId = BigInt(requireEnv("SENDER_TOKEN_ID"));

  const provider = new ethers.JsonRpcProvider(XLAYER.rpc, XLAYER.chainId);
  const wallet = new ethers.Wallet(senderKey, provider);

  console.log("TapeGuard REJECT notifier (real X Layer)");
  console.log("  guard          ", process.env.PENDING_GUARD);
  console.log("  sender wallet  ", wallet.address);
  console.log("  sender container", senderContainer);
  console.log("Listening for UpdateResolved…");

  let send: any;
  try {
    send = await loadSend();
  } catch (e) {
    console.warn("Could not load tapekit send module — will log rejects only.", e);
    send = {};
  }

  const chain =
    typeof send.createTapeSendChain === "function" ? send.createTapeSendChain() : null;

  if (!chain) {
    console.warn("createTapeSendChain not found — rejects will be logged only.");
  }

  guard.on("UpdateResolved", async (pendingId: bigint, status: number) => {
    if (Number(status) !== STATUS_REJECTED) return;

    try {
      const p = await guard.getPending(pendingId);
      const container: string = p[0];
      const contentRoot: string = p[7];

      console.log(`\n[REJECT] pendingId=${pendingId} container=${container}`);

      const subject = "TapeGuard: update rejected";
      const body =
        `Your pending update was rejected by the verifier threshold.\n` +
        `pendingId: ${pendingId}\n` +
        `container: ${container}\n` +
        `contentRoot: ${contentRoot}\n` +
        `Inspect VerdictSubmitted events and decide cancel or force-publish.`;

      if (!chain || typeof send.encodeContent !== "function") {
        console.log("  (TapeSend not fully available — logged only)");
        console.log("  subject:", subject);
        console.log("  body:\n", body);
        return;
      }

      const toEndpoint =
        typeof send.endpointId === "function"
          ? send.endpointId({ chainId: XLAYER.chainId, container })
          : null;

      if (!toEndpoint) {
        console.log("  endpoint helper missing — logged only");
        console.log(body);
        return;
      }

      const content = send.encodeContent({ subject, body, attachments: [] });

      if (typeof chain.encodeSend === "function") {
        const txData = chain.encodeSend({
          circuits,
          tokenId,
          to: toEndpoint,
          content,
          ref: ethers.hexlify(ethers.randomBytes(32)),
        });
        console.log("  encoded TapeSend tx:", txData);
        if (txData?.to && txData?.data) {
          const tx = await wallet.sendTransaction({
            to: txData.to,
            data: txData.data,
            value: txData.value ?? 0n,
          });
          console.log("  TapeSend tx", tx.hash);
          await tx.wait();
          console.log("  delivered");
        }
      } else {
        console.log("  content prepared; deliver with official TapeSend client:");
        console.log({ to: container, subject, body });
      }
    } catch (err) {
      console.error("  notify failed:", err);
    }
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
