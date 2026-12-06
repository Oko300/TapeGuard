/**
 * TapeGuard Verifier Node
 *
 * Polls for UpdateSubmitted via eth_getLogs (public RPCs often block eth_newFilter).
 *
 * Env:
 *   XLAYER_RPC, CHAIN_ID, PENDING_GUARD, VERIFIER_KEY
 *   GEMINI_API_KEY / GEMINI_API_KEY_1…
 *   PORT – health HTTP
 *   POLL_MS – default 8000
 */

import http from "node:http";
import { ethers } from "ethers";
import { scanUpdate, type PendingFile, type LiveFile } from "./scanner.js";

const XLAYER_RPC = process.env.XLAYER_RPC ?? "https://testrpc.xlayer.tech";
const PENDING_GUARD_ADDR = process.env.PENDING_GUARD ?? "";
const VERIFIER_KEY = process.env.VERIFIER_KEY ?? "";
const CHAIN_ID = Number(process.env.CHAIN_ID ?? "1952");
const PORT = Number(process.env.PORT ?? "10000");
const POLL_MS = Number(process.env.POLL_MS ?? "8000");

const SITE_REGISTRY_ADDR = "0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6";

const PENDING_GUARD_ABI = [
  "event UpdateSubmitted(address indexed container, uint256 indexed pendingId, address submitter, uint64 windowEndBlock, bytes32 contentRoot)",
  "event UpdateResolved(uint256 indexed pendingId, uint8 status)",
  "function submitVerdict(uint256 pendingId, bool approve, bytes32 reportHash) external",
  "function getPending(uint256 pendingId) view returns (address,address,uint64,uint64,uint8,uint8,uint8,bytes32)",
  "function configs(address) view returns (uint32,uint8,uint8,bool)",
];

const SITE_REGISTRY_ABI = [
  "function fileList(address container) view returns (string[])",
  "function fileInfo(address container, string path) view returns (bytes32 hash, uint256 size, uint256 chunks)",
  "function readFile(address container, string path) view returns (bytes)",
];

function startHealthServer() {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, service: "tapeguard-verifier", chainId: CHAIN_ID }));
  });
  server.listen(PORT, () => console.log(`Health server on :${PORT}`));
  return server;
}

async function fetchLiveFiles(
  registry: ethers.Contract,
  container: string
): Promise<LiveFile[]> {
  try {
    const paths: string[] = await registry.fileList(container);
    const files: LiveFile[] = [];
    for (const path of paths) {
      try {
        const info = await registry.fileInfo(container, path);
        files.push({ path, hash: info.hash, size: Number(info.size) });
      } catch {
        /* skip */
      }
    }
    return files;
  } catch {
    return [];
  }
}

async function fetchPendingFiles(
  registry: ethers.Contract,
  container: string
): Promise<PendingFile[]> {
  const liveFiles = await fetchLiveFiles(registry, container);
  const files: PendingFile[] = [];
  for (const lf of liveFiles) {
    try {
      const raw: string = await registry.readFile(container, lf.path);
      const content = Buffer.from(
        raw.startsWith("0x") ? raw.slice(2) : raw,
        "hex"
      ).toString("utf8");
      files.push({ path: lf.path, content, hash: lf.hash, size: lf.size });
    } catch {
      files.push({ path: lf.path, content: "", hash: lf.hash, size: lf.size });
    }
  }
  return files;
}

async function handleUpdate(
  guard: ethers.Contract,
  registry: ethers.Contract,
  container: string,
  pendingId: bigint,
  submitter: string,
  windowEnd: bigint,
  contentRoot: string
) {
  const id = pendingId.toString();
  console.log(`\n[NEW UPDATE] pendingId=${id}`);
  console.log(`  container   ${container}`);
  console.log(`  submitter   ${submitter}`);
  console.log(`  windowEnd   ${windowEnd}`);
  console.log(`  contentRoot ${contentRoot}`);

  try {
    const liveFiles = await fetchLiveFiles(registry, container);
    const pendingFiles = await fetchPendingFiles(registry, container);
    console.log(`  files live=${liveFiles.length} pending=${pendingFiles.length}`);

    const verdict = await scanUpdate({
      pendingId: id,
      container,
      contentRoot,
      pendingFiles,
      liveFiles,
    });

    console.log(`  approve=${verdict.approve} risk=${verdict.riskScore}`);
    console.log(`  summary=${verdict.aiSummary.slice(0, 160)}`);

    const reportHash = ethers.keccak256(ethers.toUtf8Bytes(verdict.reportJson));
    const tx = await guard.submitVerdict(pendingId, verdict.approve, reportHash);
    console.log(`  tx ${tx.hash}`);
    await tx.wait();
    console.log("  verdict confirmed");
  } catch (err) {
    console.error("  scan/verdict failed:", err);
  }
}

async function main() {
  if (!PENDING_GUARD_ADDR) {
    console.error("Set PENDING_GUARD");
    process.exit(1);
  }
  if (!VERIFIER_KEY) {
    console.error("Set VERIFIER_KEY");
    process.exit(1);
  }
  const hasGemini =
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_1 ||
    process.env.GEMINI_API_KEYS;
  if (!hasGemini && !process.env.ANTHROPIC_API_KEY) {
    console.error("Set GEMINI_API_KEY or GEMINI_API_KEY_1 / GEMINI_API_KEYS");
    process.exit(1);
  }

  startHealthServer();

  const provider = new ethers.JsonRpcProvider(XLAYER_RPC, CHAIN_ID);
  const wallet = new ethers.Wallet(VERIFIER_KEY, provider);
  const guard = new ethers.Contract(PENDING_GUARD_ADDR, PENDING_GUARD_ABI, wallet);
  const registry = new ethers.Contract(SITE_REGISTRY_ADDR, SITE_REGISTRY_ABI, provider);

  console.log("┌─ TapeGuard Verifier (poll mode) ─────────────────────────────");
  console.log("│  chain     ", CHAIN_ID);
  console.log("│  rpc       ", XLAYER_RPC);
  console.log("│  verifier  ", wallet.address);
  console.log("│  guard     ", PENDING_GUARD_ADDR);
  console.log("│  pollMs    ", POLL_MS);
  console.log("└─────────────────────────────────────────────────────────────");

  // Track processed event ids so we do not double-submit verdicts
  const seen = new Set<string>();

  // Start a few blocks behind current tip
  let fromBlock = Math.max(0, (await provider.getBlockNumber()) - 5);

  async function poll() {
    try {
      const latest = await provider.getBlockNumber();
      if (latest < fromBlock) return;

      // Cap range to avoid huge queries on free RPCs
      const toBlock = Math.min(latest, fromBlock + 2000);

      const logs = await guard.queryFilter(
        guard.filters.UpdateSubmitted(),
        fromBlock,
        toBlock
      );

      for (const log of logs) {
        // ethers v6 EventLog
        const ev = log as ethers.EventLog;
        if (!ev.args) continue;

        const container = String(ev.args[0]);
        const pendingId = ev.args[1] as bigint;
        const submitter = String(ev.args[2]);
        const windowEnd = ev.args[3] as bigint;
        const contentRoot = String(ev.args[4]);

        const key = `${ev.transactionHash}-${pendingId.toString()}`;
        if (seen.has(key)) continue;
        seen.add(key);

        await handleUpdate(
          guard,
          registry,
          container,
          pendingId,
          submitter,
          windowEnd,
          contentRoot
        );
      }

      fromBlock = toBlock + 1;
    } catch (err) {
      console.error("poll error:", (err as Error).message);
    }
  }

  console.log("Polling for UpdateSubmitted via getLogs…\n");
  await poll();
  setInterval(poll, POLL_MS);

  process.on("SIGINT", () => process.exit(0));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
