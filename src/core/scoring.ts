import { detectTyposquat } from "./typosquat";
import { analyzeBrandImpersonation } from "./brandImpersonation";
import { analyzeUrlStructure } from "./domainFeatures";
import { badgeFromCategory, categoryFromSafeScore, explanationFromFindings } from "./explainer";
import { analyzePageSignals } from "./pageSignals";
import { cleanedUrlString, getHostname } from "./urlUtils";
import type { EmailSignalSnapshot, PageSignalSnapshot, RiskResult, ScoreComponents, SignalFinding } from "../shared/types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function ageLabel(domainAgeComponent: number): string {
  if (domainAgeComponent >= 75) {
    return "Likely newly registered";
  }
  if (domainAgeComponent >= 45) {
    return "Age uncertain";
  }
  return "No high-risk age signals";
}

function scoreEmailSignals(emailSignals?: EmailSignalSnapshot): { score: number; findings: SignalFinding[] } {
  if (!emailSignals) {
    return { score: 0, findings: [] };
  }

  const findings: SignalFinding[] = [];
  if (emailSignals.displayNameBrandPretend) {
    findings.push({
      key: "email_brand_pretend",
      label: "Email urgency pattern",
      score: 55,
      detail: "Email sender display name pretends to be a trusted brand."
    });
  }
  if (emailSignals.replyToMismatch) {
    findings.push({
      key: "email_replyto_mismatch",
      label: "Email urgency pattern",
      score: 65,
      detail: "Reply-to address does not match sender domain."
    });
  }
  if (emailSignals.urgencyPattern && !emailSignals.newsletterLikely) {
    findings.push({
      key: "email_urgency",
      label: "Email urgency pattern",
      score: 58,
      detail: "Urgency language appears in the email content."
    });
  }
  if (emailSignals.impersonationPattern) {
    findings.push({
      key: "email_impersonation_pattern",
      label: "Email urgency pattern",
      score: 62,
      detail: "Email references high-trust identities (CEO/HR/Bank) unusually."
    });
  }
  if (emailSignals.attachmentRiskPattern) {
    findings.push({
      key: "email_attachment_pattern",
      label: "Email urgency pattern",
      score: 60,
      detail: "Email mentions risky attachment file patterns."
    });
  }
  if (emailSignals.linkTextMismatchCount > 0) {
    findings.push({
      key: "email_link_mismatch",
      label: "Suspicious redirect",
      score: 70,
      detail: "Email contains links where visible text and destination differ."
    });
  }

  return {
    findings,
    score: Math.min(100, findings.reduce((sum, finding) => sum + finding.score * 0.45, 0))
  };
}

export interface ScoreInput {
  url: string;
  linkText?: string;
  redirectCount?: number;
  pageSignals?: PageSignalSnapshot;
  emailSignals?: EmailSignalSnapshot;
  reputationScore?: number;
  reputationFindings?: SignalFinding[];
}

export function scoreUrl(input: ScoreInput): Omit<RiskResult, "source"> {
  const url = input.url;
  const hostname = getHostname(url) ?? "";
  const urlStructure = analyzeUrlStructure(url, input.linkText ?? "");
  const pageResult = analyzePageSignals(input.pageSignals);
  const brand = analyzeBrandImpersonation(url);
  const emailResult = scoreEmailSignals(input.emailSignals);
  const typosquat = detectTyposquat(hostname);
  const findings: SignalFinding[] = [
    ...urlStructure.findings,
    ...brand.findings,
    ...pageResult.findings,
    ...emailResult.findings,
    ...(input.reputationFindings ?? [])
  ];

  const components: ScoreComponents = {
    reputation: clamp((input.reputationScore ?? 0) + typosquat.risk * 0.6, 0, 100),
    domainAge: clamp(
      (hostname.includes("-") ? 35 : 0) +
        (/\d{2,}/.test(hostname) ? 30 : 0) +
        (hostname.length > 24 ? 20 : 0),
      0,
      100
    ),
    nlp: clamp(emailResult.score, 0, 100)
  };

  let riskValue = Math.round(0.5 * components.reputation + 0.3 * components.domainAge + 0.2 * components.nlp);
  riskValue += Math.round(urlStructure.score * 0.5 + brand.score * 0.65 + pageResult.score * 0.7);
  if ((input.redirectCount ?? 0) >= 2) {
    findings.push({
      key: "redirect_chain",
      label: "Suspicious redirect",
      score: 55,
      detail: `Link uses ${input.redirectCount} redirects before final destination.`
    });
    riskValue += 18;
  }
  const safeScore = clamp(100 - riskValue, 0, 100);
  const category = categoryFromSafeScore(safeScore);

  if (typosquat.matchedBrand && typosquat.risk > 0) {
    findings.push({
      key: "typosquat_brand",
      label: "Brand impersonation",
      score: 80,
      detail: `Domain may imitate ${typosquat.matchedBrand}.`
    });
  }
  const explained = explanationFromFindings(findings);

  return {
    url,
    normalizedUrl: url,
    score: safeScore,
    category,
    badge: badgeFromCategory(category),
    confidence: explained.confidence,
    domainAge: ageLabel(components.domainAge),
    explanation: explained.explanation,
    topReasons: explained.top,
    breakdown: {
      reputation: components.reputation,
      domainAge: components.domainAge,
      nlp: components.nlp,
      urlStructure: clamp(urlStructure.score, 0, 100),
      brandImpersonation: clamp(brand.score, 0, 100),
      pageContext: clamp(pageResult.score, 0, 100),
      emailContext: clamp(emailResult.score, 0, 100)
    },
    cleanedUrl: {
      finalDomain: hostname,
      cleaned: cleanedUrlString(url),
      suspiciousParts: urlStructure.suspiciousParts,
      redirectCount: input.redirectCount ?? 0
    },
    evaluatedAt: Date.now()
  };
}
