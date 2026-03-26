import { BRAND_ACTION_KEYWORDS, HIGH_VALUE_BRANDS } from "../shared/constants";
import type { SignalFinding } from "../shared/types";

export interface BrandImpersonationResult {
  findings: SignalFinding[];
  score: number;
}

export function analyzeBrandImpersonation(url: string): BrandImpersonationResult {
  const parsed = new URL(url);
  const hostAndPath = `${parsed.hostname}${parsed.pathname}`.toLowerCase();
  const findings: SignalFinding[] = [];

  for (const brand of HIGH_VALUE_BRANDS) {
    if (!hostAndPath.includes(brand)) {
      continue;
    }

    findings.push({
      key: `brand_presence_${brand}`,
      label: "Brand impersonation",
      score: 45,
      detail: `URL references '${brand}' in host/path.`
    });

    const nearbyAction = BRAND_ACTION_KEYWORDS.some((keyword) =>
      hostAndPath.includes(`${brand}-${keyword}`) ||
      hostAndPath.includes(`${keyword}-${brand}`) ||
      hostAndPath.includes(`/${brand}/${keyword}`) ||
      hostAndPath.includes(`/${keyword}/${brand}`) ||
      hostAndPath.includes(`${brand}${keyword}`)
    );

    if (nearbyAction) {
      findings.push({
        key: `brand_action_combo_${brand}`,
        label: "Brand impersonation",
        score: 82,
        detail: `Brand '${brand}' appears with account/security action terms.`
      });
    }
  }

  if (/(fake support|security alert|security check|account review|billing verify)/i.test(hostAndPath)) {
    findings.push({
      key: "fake_support_wording",
      label: "Brand impersonation",
      score: 64,
      detail: "URL path contains fake support/security wording."
    });
  }

  return {
    findings,
    score: Math.min(100, findings.reduce((sum, finding) => sum + finding.score * 0.35, 0))
  };
}
