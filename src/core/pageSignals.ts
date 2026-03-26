import type { PageSignalSnapshot, SignalFinding } from "../shared/types";

export interface PageSignalResult {
  findings: SignalFinding[];
  score: number;
}

export function analyzePageSignals(pageSignals?: PageSignalSnapshot): PageSignalResult {
  if (!pageSignals) {
    return { findings: [], score: 0 };
  }

  const findings: SignalFinding[] = [];

  if (pageSignals.hasPasswordField) {
    findings.push({
      key: "password_field",
      label: "Credential harvesting risk",
      score: 45,
      detail: "Page asks for password credentials."
    });
  }
  if (pageSignals.hasCreditCardField) {
    findings.push({
      key: "credit_card_field",
      label: "Credential harvesting risk",
      score: 60,
      detail: "Page asks for card/payment details."
    });
  }
  if (pageSignals.hiddenIframeCount > 1) {
    findings.push({
      key: "hidden_iframes",
      label: "Credential harvesting risk",
      score: 50,
      detail: "Page has hidden iframes that can mask malicious content."
    });
  }
  if (pageSignals.fullscreenOverlayLogin) {
    findings.push({
      key: "fullscreen_overlay",
      label: "Credential harvesting risk",
      score: 70,
      detail: "Fullscreen login overlay detected."
    });
  }
  if (pageSignals.crossDomainFormPost) {
    findings.push({
      key: "cross_domain_form_post",
      label: "Credential harvesting risk",
      score: 82,
      detail: "Form data is posted to a different domain."
    });
  }
  if (pageSignals.faviconTitleBrandMismatch) {
    findings.push({
      key: "favicon_title_mismatch",
      label: "Brand impersonation",
      score: 58,
      detail: "Favicon/title branding mismatch detected."
    });
  }
  if (pageSignals.copycatLoginPattern) {
    findings.push({
      key: "copycat_login_pattern",
      label: "Credential harvesting risk",
      score: 74,
      detail: "Copycat login page layout signals found."
    });
  }
  if (pageSignals.dynamicHrefMutationDetected) {
    findings.push({
      key: "dynamic_href_mutation",
      label: "Suspicious redirect",
      score: 55,
      detail: "Page dynamically changes link destinations."
    });
  }
  if (pageSignals.nonAnchorClickableCount >= 8) {
    findings.push({
      key: "non_anchor_clickables",
      label: "URL structure anomaly",
      score: 32,
      detail: "Page uses many non-anchor click handlers that can hide destinations."
    });
  }

  return {
    findings,
    score: Math.min(100, findings.reduce((sum, finding) => sum + finding.score * 0.4, 0))
  };
}
