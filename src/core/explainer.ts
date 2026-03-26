import { confidenceFromFindings, topFindings } from "../shared/rules";
import type { RiskBadge, RiskCategory, SignalFinding } from "../shared/types";

export function categoryFromSafeScore(score: number): RiskCategory {
  if (score >= 90) {
    return "safe";
  }
  if (score >= 50) {
    return "suspicious";
  }
  return "phishing";
}

export function badgeFromCategory(category: RiskCategory): RiskBadge {
  if (category === "safe") {
    return "safe";
  }
  if (category === "suspicious") {
    return "caution";
  }
  return "high_risk";
}

export function explanationFromFindings(findings: SignalFinding[]): {
  explanation: string;
  confidence: number;
  top: SignalFinding[];
} {
  const top = topFindings(findings, 3);
  if (top.length === 0) {
    return {
      explanation: "No strong phishing signals were found for this URL.",
      confidence: 30,
      top
    };
  }

  const reasonText = top.map((item) => item.detail.replace(/\.$/, "")).join(", ");
  return {
    explanation: `Reasons: ${reasonText}.`,
    confidence: confidenceFromFindings(top),
    top
  };
}
