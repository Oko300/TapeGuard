#!/usr/bin/env npx tsx
/**
 * Deploy PendingGuard to X Layer and print the address.
 * Run: DEPLOYER_KEY=0x... npx tsx scripts/deploy-guard.ts
 */
import { ethers } from "ethers";
import { readFileSync } from "fs";
import { join } from "path";

const RPC  = process.env.XLAYER_RPC    ?? "https://rpc.xlayer.tech";
const KEY  = process.env.DEPLOYER_KEY  ?? "";

if (!KEY) { console.error("Set DEPLOYER_KEY"); process.exit(1); }

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC, 196);
  const wallet   = new ethers.Wallet(KEY, provider);
  console.log("Deployer:", wallet.address);
  console.log("Balance: ", ethers.formatEther(await provider.getBalance(wallet.address)), "OKB");

  // Load compiled artifact (run: cd contracts && forge build first)
  const artifact = JSON.parse(
    readFileSync(join("contracts","out","PendingGuard.sol","PendingGuard.json"), "utf8")
  );
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, wallet);
  console.log("Deploying PendingGuard...");
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log("\n✅ PendingGuard deployed:", address);
  console.log("Add to .env:  PENDING_GUARD=" + address);
  console.log("Add to .env:  VITE_PENDING_GUARD=" + address);
}

main().catch(e => { console.error(e); process.exit(1); });
