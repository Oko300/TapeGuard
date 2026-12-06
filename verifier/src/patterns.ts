/**
 * TapeGuard — Known malicious patterns, signatures, and heuristics.
 * Used by the AI scanner as a fast pre-filter before the LLM call.
 */

// ─── Known wallet-drainer function signatures ────────────────────────────────
export const DRAINER_SIGNATURES = [
  "setApprovalForAll",
  "transferFrom",
  "safeTransferFrom",
  "approve(",
  "permit(",
  "permitAll",
  "seaport",
  "fulfillBasicOrder",
  "atomicMatch_",
  "matchOrders",
  "execute(",
  "multicall(",
  "sweepCollection",
  "bulkTransfer",
];

// ─── Known bad contract addresses (drainers, exploits) ───────────────────────
export const KNOWN_BAD_ADDRESSES = new Set([
  "0x0000000000000000000000000000000000000000",
  // Add known drainer contracts as discovered
  "0xb16c1342e617a5b6e4b631eb114483fdb289c0a4", // known NFT drainer
  "0x60f80121c31a0d46b5279700f9df786054aa5ee5", // known phishing contract
]);

// ─── Obfuscation patterns ────────────────────────────────────────────────────
export const OBFUSCATION_PATTERNS = [
  /eval\s*\(/gi,
  /Function\s*\(\s*['"`]/gi,
  /atob\s*\(/gi,
  /fromCharCode/gi,
  /\\x[0-9a-f]{2}/gi,     // hex-encoded strings
  /\\u[0-9a-f]{4}/gi,     // unicode escapes in strings
  /document\['write'\]/gi,
  /window\['eval'\]/gi,
  /setTimeout\s*\(\s*['"`]/gi,
  /setInterval\s*\(\s*['"`]/gi,
];

// ─── Phishing patterns ───────────────────────────────────────────────────────
export const PHISHING_PATTERNS = [
  /connect.*wallet.*claim/gi,
  /exclusive.*airdrop/gi,
  /verify.*wallet.*mint/gi,
  /urgent.*action.*required/gi,
  /you.*have.*been.*selected/gi,
  /claim.*reward.*now/gi,
  /metamask.*migration/gi,
  /wallet.*compromised/gi,
];

// ─── Auto-sign patterns (signing without explicit user confirmation) ──────────
export const AUTO_SIGN_PATTERNS = [
  /eth_sign\s*\(/gi,
  /personal_sign\s*\(/gi,
  /signTypedData/gi,
  /signTransaction/gi,
  /wallet\.sign/gi,
  /provider\.send\s*\(\s*['"`]eth_sign/gi,
];

// ─── Suspicious external domains ─────────────────────────────────────────────
export const SUSPICIOUS_DOMAINS = [
  /discord\.gift/gi,
  /metamask-\w+\.com/gi,
  /wallet-\w+\.io/gi,
  /claim-\w+\.xyz/gi,
  /airdrop-\w+/gi,
  /free-\w+-nft/gi,
];

// ─── Structural risk scoring ─────────────────────────────────────────────────
export interface PatternMatch {
  pattern: string;
  matches: string[];
  riskScore: number;
}

export function scanForPatterns(content: string, filePath: string): PatternMatch[] {
  const results: PatternMatch[] = [];

  // Drainer signatures
  for (const sig of DRAINER_SIGNATURES) {
    if (content.includes(sig)) {
      results.push({
        pattern: `drainer_signature:${sig}`,
        matches: [sig],
        riskScore: 15,
      });
    }
  }

  // Obfuscation
  for (const pattern of OBFUSCATION_PATTERNS) {
    const found = content.match(pattern);
    if (found) {
      results.push({
        pattern: `obfuscation:${pattern.source}`,
        matches: found.slice(0, 3),
        riskScore: 25,
      });
    }
  }

  // Phishing language
  for (const pattern of PHISHING_PATTERNS) {
    const found = content.match(pattern);
    if (found) {
      results.push({
        pattern: `phishing:${pattern.source}`,
        matches: found.slice(0, 3),
        riskScore: 30,
      });
    }
  }

  // Auto-sign
  for (const pattern of AUTO_SIGN_PATTERNS) {
    const found = content.match(pattern);
    if (found) {
      results.push({
        pattern: `auto_sign:${pattern.source}`,
        matches: found.slice(0, 3),
        riskScore: 35,
      });
    }
  }

  // Suspicious domains
  for (const pattern of SUSPICIOUS_DOMAINS) {
    const found = content.match(pattern);
    if (found) {
      results.push({
        pattern: `suspicious_domain:${pattern.source}`,
        matches: found.slice(0, 3),
        riskScore: 40,
      });
    }
  }

  // Embedded bad addresses
  const addressMatches = content.match(/0x[0-9a-fA-F]{40}/g) ?? [];
  for (const addr of addressMatches) {
    if (KNOWN_BAD_ADDRESSES.has(addr.toLowerCase())) {
      results.push({
        pattern: `known_bad_address:${addr}`,
        matches: [addr],
        riskScore: 80,
      });
    }
  }

  return results;
}

// ─── Structural change score (0 = identical, 100 = completely different) ─────
export function structuralChangeSocre(
  livePaths: string[],
  pendingPaths: string[]
): number {
  const liveSet = new Set(livePaths);
  const pendingSet = new Set(pendingPaths);

  const added = pendingPaths.filter((p) => !liveSet.has(p)).length;
  const removed = livePaths.filter((p) => !pendingSet.has(p)).length;
  const total = Math.max(livePaths.length, pendingPaths.length, 1);

  return Math.min(100, Math.round(((added + removed) / total) * 100));
}
