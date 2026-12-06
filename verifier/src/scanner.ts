/**
 * TapeGuard — AI Scanner (Gemini backend with multi-key rotation)
 *
 * Env (any of these work):
 *   GEMINI_API_KEY
 *   GEMINI_API_KEY_1, GEMINI_API_KEY_2, GEMINI_API_KEY_3, ...
 *   GEMINI_API_KEYS=key1,key2,key3   (comma-separated)
 *   SCAN_TIMEOUT_MS – default 120000
 */

import { scanForPatterns } from "./patterns.js";
import { buildDiff, formatDiffForPrompt } from "./diff.js";

const SCAN_TIMEOUT_MS = Number(process.env.SCAN_TIMEOUT_MS ?? "120000");
const GEMINI_MODEL = "gemini-1.5-flash";

function loadGeminiKeys(): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();

  const add = (k?: string) => {
    const v = (k ?? "").trim();
    if (!v || seen.has(v)) return;
    seen.add(v);
    keys.push(v);
  };

  add(process.env.GEMINI_API_KEY);

  if (process.env.GEMINI_API_KEYS) {
    for (const part of process.env.GEMINI_API_KEYS.split(",")) add(part);
  }

  for (let i = 1; i <= 20; i++) {
    add(process.env[`GEMINI_API_KEY_${i}`]);
  }

  return keys;
}

let keyCursor = 0;

function nextKey(keys: string[]): string {
  const key = keys[keyCursor % keys.length];
  keyCursor = (keyCursor + 1) % keys.length;
  return key;
}

function isQuotaError(status: number, body: string): boolean {
  if (status === 429 || status === 403) return true;
  const b = body.toLowerCase();
  return (
    b.includes("quota") ||
    b.includes("rate limit") ||
    b.includes("resource_exhausted") ||
    b.includes("too many requests")
  );
}

async function callGemini(prompt: string, keys: string[]): Promise<string> {
  if (keys.length === 0) throw new Error("No GEMINI_API_KEY set");

  let lastError = "unknown";
  const attempts = keys.length;

  for (let i = 0; i < attempts; i++) {
    const apiKey = nextKey(keys);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), SCAN_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 1024, temperature: 0.1 },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      const bodyText = await response.text();

      if (!response.ok) {
        lastError = `Gemini ${response.status}: ${bodyText.slice(0, 200)}`;
        if (isQuotaError(response.status, bodyText)) {
          console.warn(`Gemini key hit limit (${response.status}), rotating…`);
          continue;
        }
        throw new Error(lastError);
      }

      const data = JSON.parse(bodyText) as any;
      const rawText: string =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return rawText;
    } catch (err) {
      clearTimeout(timeout);
      lastError = (err as Error).message;
      if (lastError.includes("abort")) throw new Error("Gemini request timed out");
      // network errors: try next key
      console.warn(`Gemini call failed (${lastError}), trying next key…`);
    }
  }

  throw new Error(`All Gemini keys failed. Last: ${lastError}`);
}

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

// ─── Main scan ───────────────────────────────────────────────────────────────

export async function scanUpdate(input: ScanInput): Promise<ScanVerdict> {
  const { pendingId, container, contentRoot, pendingFiles, liveFiles } = input;
  const keys = loadGeminiKeys();
  if (keys.length === 0) throw new Error("Set GEMINI_API_KEY or GEMINI_API_KEY_1…");

  const reasons: string[] = [];
  let riskScore = 0;
  const allPatternMatches: string[] = [];

  for (const file of pendingFiles) {
    if (!/\.(js|ts|html|htm|wasm)$/.test(file.path)) continue;
    const matches = scanForPatterns(file.content, file.path);
    for (const m of matches) {
      riskScore = Math.min(100, riskScore + m.riskScore);
      allPatternMatches.push(`[${file.path}] ${m.pattern}: ${m.matches.join(", ")}`);
    }
  }
  if (allPatternMatches.length > 0) {
    reasons.push(`Pattern scan flagged ${allPatternMatches.length} issue(s)`);
  }

  const liveMap = new Map(liveFiles.map((f) => [f.path, { hash: f.hash, size: f.size }]));
  const pendingMap = new Map(
    pendingFiles.map((f) => [f.path, { hash: f.hash, size: f.size }])
  );
  const diff = buildDiff(liveMap, pendingMap);
  const diffSummary = formatDiffForPrompt(diff);

  if (diff.isFullReplace) {
    riskScore = Math.min(100, riskScore + 30);
    reasons.push("Full site replace detected (>80% of files changed)");
  } else if (diff.structuralChangeScore > 50) {
    riskScore = Math.min(100, riskScore + 15);
    reasons.push(`High structural change score: ${diff.structuralChangeScore}/100`);
  }

  const fileSnippets = pendingFiles
    .filter((f) => /\.(js|html|htm)$/.test(f.path))
    .map((f) => {
      const preview =
        f.content.length > 4000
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

  let aiSummary = "AI scan did not complete";
  let aiApprove = riskScore < 60;

  try {
    const rawText = await callGemini(prompt, keys);
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    aiApprove = parsed.approve;
    riskScore = Math.max(riskScore, parsed.riskScore ?? 0);
    aiSummary = parsed.summary ?? "No summary provided";

    if (parsed.findings?.length) reasons.push(...parsed.findings);
    reasons.push(`AI recommendation: ${parsed.recommendation}`);
  } catch (err) {
    const msg = (err as Error).message;
    reasons.push(`AI scan error: ${msg}`);
    aiApprove = riskScore < 60;
    aiSummary = `AI scan failed (${msg}). Decision based on pattern scan only.`;
  }

  const approve = aiApprove && riskScore < 60;
  if (!approve && reasons.length === 0) {
    reasons.push("Risk score too high based on combined pattern + AI analysis");
  }

  const report = {
    version: "tapeguard-scanner-0.2",
    model: GEMINI_MODEL,
    geminiKeysConfigured: keys.length,
    scannedAt: new Date().toISOString(),
    pendingId,
    container,
    contentRoot,
    approve,
    riskScore,
    structuralChangeScore: diff.structuralChangeScore,
    patternMatches: allPatternMatches,
    reasons,
    aiSummary,
    diff: {
      added: diff.addedCount,
      removed: diff.removedCount,
      modified: diff.modifiedCount,
      unchanged: diff.unchangedCount,
      isFullReplace: diff.isFullReplace,
    },
  };

  return {
    approve,
    riskScore,
    reasons,
    patternMatches: allPatternMatches,
    structuralChangeScore: diff.structuralChangeScore,
    aiSummary,
    reportJson: JSON.stringify(report, null, 2),
  };
}
