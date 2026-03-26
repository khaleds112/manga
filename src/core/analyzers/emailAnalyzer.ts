import type { EmailSignalSnapshot, SignalFinding } from "../../shared/types";

export function runEmailAnalyzer(emailSignals?: EmailSignalSnapshot): { score: number; findings: SignalFinding[] } {
  if (!emailSignals) {
    return { score: 0, findings: [] };
  }

  const findings: SignalFinding[] = [];
  if (emailSignals.urgencyPattern) {
    findings.push({
      key: "email_urgency",
      label: "Email urgency pattern",
      score: 58,
      detail: "Urgency language appears in email context."
    });
  }
  if (emailSignals.replyToMismatch) {
    findings.push({
      key: "email_reply_to_mismatch",
      label: "Email urgency pattern",
      score: 65,
      detail: "Reply-to mismatch appears in sender data."
    });
  }

  return {
    score: Math.min(100, findings.reduce((sum, finding) => sum + finding.score * 0.5, 0)),
    findings
  };
}
