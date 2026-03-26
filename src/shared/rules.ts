import type { SignalFinding } from "./types";

export function topFindings(findings: SignalFinding[], limit = 3): SignalFinding[] {
  return [...findings].sort((a, b) => b.score - a.score).slice(0, limit);
}

export function confidenceFromFindings(findings: SignalFinding[]): number {
  if (findings.length === 0) {
    return 25;
  }
  const strong = findings.filter((f) => f.score >= 70).length;
  const medium = findings.filter((f) => f.score >= 40 && f.score < 70).length;
  return Math.min(95, 35 + strong * 18 + medium * 8);
}
