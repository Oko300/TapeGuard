/**
 * Shared helpers for TapeGuard CLI scripts.
 * All chain interaction targets real X Layer (196).
 */

import { ethers } from "ethers";

export const XLAYER = {
  chainId: 196,
  rpc: process.env.XLAYER_RPC ?? "https://rpc.xlayer.tech",
  opener: "0x536add8f30f03b69f6fbf29d425a816a0dc50106",
  siteRegistry: "0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6",
  hub: "0xe61A9C7213a6Aa616C246a2B569e555B417b25ee",
} as const;

export const PENDING_GUARD_ABI = [
  "function enable(address container, uint32 windowBlocks, uint8 threshold, uint8 fallbackPolicy) external",
  "function setConfig(address container, uint32 windowBlocks, uint8 threshold, uint8 fallbackPolicy) external",
  "function addVerifier(address container, address verifier) external",
  "function removeVerifier(address container, address verifier) external",
  "function submitUpdate(address container, bytes32 contentRoot) external returns (uint256)",
  "function submitVerdict(uint256 pendingId, bool approve, bytes32 reportHash) external",
  "function forcePublish(uint256 pendingId) external",
  "function cancel(uint256 pendingId) external",
  "function resolveExpired(uint256 pendingId) external",
  "function getPending(uint256 pendingId) view returns (address,address,uint64,uint64,uint8,uint8,uint8,bytes32)",
  "function configs(address) view returns (uint32,uint8,uint8,bool)",
  "function isHolder(address container, address account) view returns (bool)",
  "event UpdateSubmitted(address indexed container, uint256 indexed pendingId, address submitter, uint64 windowEndBlock, bytes32 contentRoot)",
  "event VerdictSubmitted(uint256 indexed pendingId, address indexed verifier, bool approve, bytes32 reportHash)",
  "event UpdateResolved(uint256 indexed pendingId, uint8 status)",
] as const;

// FallbackPolicy enum: 0=Publish, 1=StayBlocked, 2=AutoCancel
export const FallbackPolicy = {
  Publish: 0,
  StayBlocked: 1,
  AutoCancel: 2,
} as const;

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing env ${name}`);
    process.exit(1);
  }
  return v;
}

export function getProvider() {
  return new ethers.JsonRpcProvider(XLAYER.rpc, XLAYER.chainId);
}

export function getWallet() {
  const key = requireEnv("PRIVATE_KEY");
  return new ethers.Wallet(key, getProvider());
}

export function getGuard() {
  const addr = requireEnv("PENDING_GUARD");
  return new ethers.Contract(addr, PENDING_GUARD_ABI, getWallet());
}

export function getGuardReadOnly() {
  const addr = requireEnv("PENDING_GUARD");
  return new ethers.Contract(addr, PENDING_GUARD_ABI, getProvider());
}
