/**
 * TapeGuard — AI Scanner (Gemini backend)
 *
 * Fetches pending files, runs pattern detection + structural diff,
 * then sends everything to Google Gemini for a final verdict.
 *
 * Env:
 *   GEMINI_API_KEY   – required
 *   SCAN_TIMEOUT_MS  – default 120_000
 */

import { scanForPatterns, structuralChangeSocre } from "./patterns.js";
import { buildDiff, formatDiffForPrompt } from "./diff.js";

const GEMINI_API_KEY  = process.env.GEMINI_API_KEY ?? "";
const SCAN_TIMEOUT_MS = Number(process.env.SCAN_TIMEOUT_MS ?? "120000");
const GEMINI_MODEL    = "gemini-2.0-flash";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface PendingFile {
  path: string;
  content: string;
  hash: string;
  size: number;
}

export interface LiveFile {
  path: string;
  hash: string;
  size: number;
}

export interface ScanInput {
  pendingId: string;
  container: string;
  contentRoot: string;
  pendingFiles: PendingFile[];
  liveFiles: LiveFile[];
}

export interface ScanVerdict {
  approve: boolean;
  riskScore: number;
  reasons: string[];
  patternMatches: string[];
  structuralChangeScore: number;
  aiSummary: string;
  reportJson: string;
}

// ─── Main scan function ───────────────────────────────────────────────────────

export async function scanUpdate(input: ScanInput): Promise<ScanVerdict> {
  const { pendingId, container, contentRoot, pendingFiles, liveFiles } = input;

  if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not set");

  const reasons: string[] = [];
  let riskScore = 0;
  const allPatternMatches: string[] = [];

  // ── Step 1: Pattern scan ──────────────────────────────────────────────────
  for (const file of pendingFiles) {
    const isCode = /\.(js|ts|html|htm|wasm)$/.test(file.path);
    if (!isCode) continue;
    const matches = scanForPatterns(file.content, file.path);
    for (const m of matches) {
      riskScore = Math.min(100, riskScore + m.riskScore);
      allPatternMatches.push(`[${file.path}] ${m.pattern}: ${m.matches.join(", ")}`);
    }
  }
  if (allPatternMatches.length > 0) {
    reasons.push(`Pattern scan flagged ${allPatternMatches.length} issue(s)`);
  }

  // ── Step 2: Structural diff ───────────────────────────────────────────────
  const liveMap    = new Map(liveFiles.map(f => [f.path, { hash: f.hash, size: f.size }]));
  const pendingMap = new Map(pendingFiles.map(f => [f.path, { hash: f.hash, size: f.size }]));
  const diff       = buildDiff(liveMap, pendingMap);
  const diffSummary = formatDiffForPrompt(diff);

  if (diff.isFullReplace) {
    riskScore = Math.min(100, riskScore + 30);
    reasons.push("Full site replace detected (>80% of files changed)");
  } else if (diff.structuralChangeScore > 50) {
    riskScore = Math.min(100, riskScore + 15);
    reasons.push(`High structural change score: ${diff.structuralChangeScore}/100`);
  }

  // ── Step 3: Build Gemini prompt ───────────────────────────────────────────
  const fileSnippets = pendingFiles
    .filter(f => /\.(js|html|htm)$/.test(f.path))
    .map(f => {
      const preview = f.content.length > 4000
        ? f.content.slice(0, 4000) + "\n... [truncated]"
        : f.content;
      return `### ${f.path} (${f.size} bytes)\n\`\`\`\n${preview}\n\`\`\``;
    })
    .join("\n\n");

  const prompt = `You are a smart contract security expert and frontend security analyst.
You are reviewing a pending update to a DeWEB on-chain website (TapeOut protocol on X Layer blockchain).
The update will NOT go live until you approve it.

CONTAINER: ${container}
PENDING ID: ${pendingId}
CONTENT ROOT: ${contentRoot}

${diffSummary}

PATTERN SCAN RESULTS (automated):
${allPatternMatches.length > 0 ? allPatternMatches.join("\n") : "No patterns flagged."}

CURRENT RISK SCORE FROM PATTERNS: ${riskScore}/100

FILE CONTENT (key files only):
${fileSnippets || "(no readable JS/HTML files in this update)"}

TASK:
Analyze the code and diff for: wallet drainers, phishing, obfuscation, malicious redirects, auto-signing logic, sudden replacement of legitimate code with malicious code.

Output ONLY valid JSON in this exact format, nothing else, no markdown fences:
{"approve":true,"riskScore":0,"summary":"plain english summary","findings":["finding1"],"recommendation":"approve"}

If approve is false, riskScore must be 60 or above. If approve is true, riskScore must be below 60.`;

  // ── Step 4: Call Gemini API ───────────────────────────────────────────────
  let aiSummary = "AI scan did not complete";
  let aiApprove = riskScore < 60;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), SCAN_TIMEOUT_MS);

    const response = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 1024, temperature: 0.1 },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Gemini API error ${response.status}: ${err}`);
    }

    const data = (await response.json()) as any;
    const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    // Strip markdown fences if Gemini added them
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    aiApprove  = parsed.approve;
    riskScore  = Math.max(riskScore, parsed.riskScore ?? 0);
    aiSummary  = parsed.summary ?? "No summary provided";

    if (parsed.findings?.length) reasons.push(...parsed.findings);
    reasons.push(`AI recommendation: ${parsed.recommendation}`);

  } catch (err) {
    const msg = (err as Error).message;
    reasons.push(`AI scan error: ${msg}`);
    aiApprove = riskScore < 60;
    aiSummary = `AI scan failed (${msg}). Decision based on pattern scan only.`;
  }

  // ── Step 5: Final verdict ─────────────────────────────────────────────────
  const approve = aiApprove && riskScore < 60;
  if (!approve && reasons.length === 0) {
    reasons.push("Risk score too high based on combined pattern + AI analysis");
  }

  const report = {
    version: "tapeguard-scanner-0.1",
    model: GEMINI_MODEL,
    scannedAt: new Date().toISOString(),
    pendingId, container, contentRoot,
    approve, riskScore,
    structuralChangeScore: diff.structuralChangeScore,
    patternMatches: allPatternMatches,
    reasons, aiSummary,
    diff: {
      added: diff.addedCount, removed: diff.removedCount,
      modified: diff.modifiedCount, unchanged: diff.unchangedCount,
      isFullReplace: diff.isFullReplace,
    },
  };

  return {
    approve, riskScore, reasons,
    patternMatches: allPatternMatches,
    structuralChangeScore: diff.structuralChangeScore,
    aiSummary,
    reportJson: JSON.stringify(report, null, 2),
  };
}
