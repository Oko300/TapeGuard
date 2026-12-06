/**
 * TapeGuard — Diff engine.
 * Compares a pending update's file list against the currently live
 * SiteRegistry state and returns a structured diff for the AI scanner.
 */

export interface FileDiff {
  path: string;
  status: "added" | "removed" | "modified" | "unchanged";
  liveHash?: string;
  pendingHash?: string;
  liveSize?: number;
  pendingSize?: number;
}

export interface SiteDiff {
  files: FileDiff[];
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  unchangedCount: number;
  structuralChangeScore: number; // 0–100
  isFullReplace: boolean;        // true when >80% of files changed
}

/**
 * Build a diff between the live registry state and a pending update.
 *
 * @param liveFiles   Map of path → { hash, size } from the live SiteRegistry
 * @param pendingFiles Map of path → { hash, size } from the pending update payload
 */
export function buildDiff(
  liveFiles: Map<string, { hash: string; size: number }>,
  pendingFiles: Map<string, { hash: string; size: number }>
): SiteDiff {
  const diffs: FileDiff[] = [];

  // Files in pending
  for (const [path, pending] of pendingFiles) {
    const live = liveFiles.get(path);
    if (!live) {
      diffs.push({
        path,
        status: "added",
        pendingHash: pending.hash,
        pendingSize: pending.size,
      });
    } else if (live.hash !== pending.hash) {
      diffs.push({
        path,
        status: "modified",
        liveHash: live.hash,
        pendingHash: pending.hash,
        liveSize: live.size,
        pendingSize: pending.size,
      });
    } else {
      diffs.push({
        path,
        status: "unchanged",
        liveHash: live.hash,
        pendingHash: pending.hash,
        liveSize: live.size,
        pendingSize: pending.size,
      });
    }
  }

  // Files removed (in live but not in pending)
  for (const [path, live] of liveFiles) {
    if (!pendingFiles.has(path)) {
      diffs.push({
        path,
        status: "removed",
        liveHash: live.hash,
        liveSize: live.size,
      });
    }
  }

  const addedCount = diffs.filter((d) => d.status === "added").length;
  const removedCount = diffs.filter((d) => d.status === "removed").length;
  const modifiedCount = diffs.filter((d) => d.status === "modified").length;
  const unchangedCount = diffs.filter((d) => d.status === "unchanged").length;
  const totalFiles = Math.max(liveFiles.size, pendingFiles.size, 1);
  const changedFiles = addedCount + removedCount + modifiedCount;
  const structuralChangeScore = Math.min(100, Math.round((changedFiles / totalFiles) * 100));

  return {
    files: diffs,
    addedCount,
    removedCount,
    modifiedCount,
    unchangedCount,
    structuralChangeScore,
    isFullReplace: structuralChangeScore > 80,
  };
}

/**
 * Format a diff summary for the AI prompt.
 */
export function formatDiffForPrompt(diff: SiteDiff): string {
  const lines: string[] = [
    `Site diff summary:`,
    `  Added:     ${diff.addedCount} files`,
    `  Removed:   ${diff.removedCount} files`,
    `  Modified:  ${diff.modifiedCount} files`,
    `  Unchanged: ${diff.unchangedCount} files`,
    `  Structural change score: ${diff.structuralChangeScore}/100`,
    diff.isFullReplace ? "  ⚠️  FULL SITE REPLACE DETECTED" : "",
    "",
    "Changed files:",
  ];

  for (const f of diff.files.filter((d) => d.status !== "unchanged")) {
    lines.push(`  [${f.status.toUpperCase()}] ${f.path}`);
    if (f.liveHash && f.pendingHash && f.liveHash !== f.pendingHash) {
      lines.push(`    live:    ${f.liveHash}`);
      lines.push(`    pending: ${f.pendingHash}`);
    }
  }

  return lines.filter((l) => l !== "").join("\n");
}
