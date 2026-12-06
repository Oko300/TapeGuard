/**
 * TapeGuard — hook for reading pending updates from the PendingGuard contract.
 */

import { useState, useCallback } from "react";
import { ethers } from "ethers";
import { ADDRESSES, PENDING_GUARD_ABI, STATUS_LABELS, XLAYER_RPC } from "../lib/contracts.js";

export interface PendingUpdate {
  id: string;
  container: string;
  submitter: string;
  submittedAtBlock: string;
  windowEndBlock: string;
  status: typeof STATUS_LABELS[number];
  statusIndex: number;
  approveCount: number;
  rejectCount: number;
  contentRoot: string;
}

export function usePendingGuard(signer: ethers.JsonRpcSigner | null) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const getContract = useCallback(
    (readOnly = false) => {
      const provider = readOnly
        ? new ethers.JsonRpcProvider(XLAYER_RPC, 196)
        : signer;
      if (!provider) throw new Error("Not connected");
      if (!ADDRESSES.pendingGuard) throw new Error("VITE_PENDING_GUARD not set");
      return new ethers.Contract(ADDRESSES.pendingGuard, PENDING_GUARD_ABI, provider);
    },
    [signer]
  );

  const fetchPending = useCallback(async (pendingId: string): Promise<PendingUpdate | null> => {
    try {
      const contract = getContract(true);
      const p = await contract.getPending(BigInt(pendingId));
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
    } catch {
      return null;
    }
  }, [getContract]);

  const enable = useCallback(
    async (container: string, windowBlocks: number, threshold: number, fallback: number) => {
      setLoading(true); setError(null); setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).enable(container, windowBlocks, threshold, fallback);
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  const addVerifier = useCallback(
    async (container: string, verifier: string) => {
      setLoading(true); setError(null); setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).addVerifier(container, verifier);
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  const forcePublish = useCallback(
    async (pendingId: string) => {
      setLoading(true); setError(null); setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).forcePublish(BigInt(pendingId));
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  const cancel = useCallback(
    async (pendingId: string) => {
      setLoading(true); setError(null); setTxHash(null);
      try {
        const contract = getContract();
        const tx = await (contract as any).cancel(BigInt(pendingId));
        setTxHash(tx.hash);
        await tx.wait();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [getContract]
  );

  return { loading, error, txHash, fetchPending, enable, addVerifier, forcePublish, cancel };
}
