/**
 * TapeGuard — hook for PendingGuard reads/writes on X Layer testnet (1952).
 */

import { useState, useCallback } from "react";
import { ethers } from "ethers";
import {
  ADDRESSES,
  PENDING_GUARD_ABI,
  STATUS_LABELS,
  XLAYER_RPC,
  XLAYER_CHAIN_ID,
} from "../lib/contracts.js";

export interface PendingUpdate {
  id: string;
  container: string;
  submitter: string;
  submittedAtBlock: string;
  windowEndBlock: string;
  status: (typeof STATUS_LABELS)[number];
  statusIndex: number;
  approveCount: number;
  rejectCount: number;
  contentRoot: string;
}

function friendlyError(err: unknown): string {
  const msg = (err as Error)?.message || String(err);
  const data = msg.toLowerCase();
  if (data.includes("f2a5f75a") || data.includes("alreadyenabled")) {
    return "Already enabled for this container (done at deploy). Skip Enable — use Submit / Check Update.";
  }
  if (data.includes("notholder") || data.includes("not holder")) {
    return "Not the Circuit NFT holder for this container. Mint the test NFT first.";
  }
  if (data.includes("notenabled")) {
    return "Guard not enabled for this container.";
  }
  if (data.includes("notallowedverifier")) {
    return "This wallet is not a registered verifier for the container.";
  }
  if (data.includes("user rejected") || data.includes("user denied")) {
    return "Transaction rejected in wallet.";
  }
  // Keep short
  if (msg.length > 180) return msg.slice(0, 180) + "…";
  return msg;
}

export function usePendingGuard(signer: ethers.JsonRpcSigner | null) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const getContract = useCallback(
    (readOnly = false) => {
      if (readOnly) {
        const provider = new ethers.JsonRpcProvider(XLAYER_RPC, XLAYER_CHAIN_ID);
        if (!ADDRESSES.pendingGuard) throw new Error("VITE_PENDING_GUARD not set");
        return new ethers.Contract(ADDRESSES.pendingGuard, PENDING_GUARD_ABI, provider);
      }
      if (!signer) throw new Error("Not connected");
      if (!ADDRESSES.pendingGuard) throw new Error("VITE_PENDING_GUARD not set");
      return new ethers.Contract(ADDRESSES.pendingGuard, PENDING_GUARD_ABI, signer);
    },
    [signer]
  );

  const fetchPending = useCallback(
    async (pendingId: string): Promise<PendingUpdate | null> => {
      setError(null);
      try {
        const contract = getContract(true);
        const p = await contract.getPending(BigInt(pendingId));
        // empty container means unused id
        if (!p[0] || p[0] === ethers.ZeroAddress) return null;
        const statusIndex = Number(p[4]);
        return {
          id: pendingId,
          container: p[0],
          submitter: p[1],
          submittedAtBlock: p[2].toString(),
          windowEndBlock: p[3].toString(),
          status: STATUS_LABELS[statusIndex] ?? "Unknown",
          statusIndex,
          approveCount: Number(p[5]),
          rejectCount: Number(p[6]),
          contentRoot: p[7],
        };
      } catch (err) {
        setError(friendlyError(err));
        return null;
      }
    },
    [getContract]
  );

  const enable = useCallback(
    async (container: string, windowBlocks: number, threshold: number, fallback: number) => {
      setLoading(true);
      setError(null);
      setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).enable(container, windowBlocks, threshold, fallback);
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError(friendlyError(err));
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  const addVerifier = useCallback(
    async (container: string, verifier: string) => {
      setLoading(true);
      setError(null);
      setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).addVerifier(container, verifier);
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError(friendlyError(err));
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  const forcePublish = useCallback(
    async (pendingId: string) => {
      setLoading(true);
      setError(null);
      setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).forcePublish(BigInt(pendingId));
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError(friendlyError(err));
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  const cancel = useCallback(
    async (pendingId: string) => {
      setLoading(true);
      setError(null);
      setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).cancel(BigInt(pendingId));
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError(friendlyError(err));
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  return { loading, error, txHash, fetchPending, enable, addVerifier, forcePublish, cancel };
}
