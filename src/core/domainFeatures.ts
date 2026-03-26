import { entropyRiskScore } from "./entropy";
import {
  getHostname,
  getPort,
  hasAtSymbol,
  hasPunycode,
  hasUnicodeConfusable,
  hasZeroWidthChars,
  isIpAddressHost,
  suspiciousBase64ParamCount
} from "./urlUtils";
import { SUSPICIOUS_TLDS } from "../shared/constants";
import type { SignalFinding } from "../shared/types";

function extractTld(hostname: string): string {
  const parts = hostname.split(".");
  return (parts[parts.length - 1] ?? "").toLowerCase();
}

export interface UrlFeatureResult {
  findings: SignalFinding[];
  score: number;
  suspiciousParts: string[];
}

export function analyzeUrlStructure(url: string, linkText = ""): UrlFeatureResult {
  const findings: SignalFinding[] = [];
  const suspiciousParts: string[] = [];
  const parsed = new URL(url);
  const hostname = getHostname(url) ?? "";
  const tld = extractTld(hostname);
  const port = getPort(url);
  const subdomainCount = Math.max(0, hostname.split(".").length - 2);

  if (SUSPICIOUS_TLDS.has(tld)) {
    findings.push({
      key: "suspicious_tld",
      label: "URL structure anomaly",
      score: 50,
      detail: `Domain uses higher-risk TLD (.${tld}).`
    });
    suspiciousParts.push(`TLD: .${tld}`);
  }

  if (subdomainCount >= 3) {
    findings.push({
      key: "excessive_subdomains",
      label: "URL structure anomaly",
      score: 52,
      detail: `URL uses ${subdomainCount} subdomain levels.`
    });
    suspiciousParts.push(`Subdomains: ${subdomainCount}`);
  }

  if (isIpAddressHost(hostname)) {
    findings.push({
      key: "ip_address_url",
      label: "URL structure anomaly",
      score: 78,
      detail: "URL uses an IP address host instead of a normal domain."
    });
    suspiciousParts.push("IP host");
  }

  if (hasPunycode(hostname) || hasUnicodeConfusable(hostname)) {
    findings.push({
      key: "idn_or_punycode",
      label: "URL structure anomaly",
      score: 70,
      detail: "Domain uses punycode or mixed Unicode characters."
    });
    suspiciousParts.push("IDN/Punycode");
  }

  if (hasAtSymbol(url)) {
    findings.push({
      key: "at_symbol",
      label: "URL structure anomaly",
      score: 65,
      detail: "URL contains '@', a common obfuscation trick."
    });
    suspiciousParts.push("@ symbol");
  }

  if (parsed.search.length > 140) {
    findings.push({
      key: "long_query",
      label: "URL structure anomaly",
      score: 44,
      detail: "URL has an unusually long query string."
    });
    suspiciousParts.push("Long query");
  }

  const hyphens = (hostname.match(/-/g) ?? []).length;
  const numbers = (hostname.match(/\d/g) ?? []).length;
  if (hyphens >= 3 || numbers >= 4) {
    findings.push({
      key: "many_hyphens_numbers",
      label: "URL structure anomaly",
      score: 45,
      detail: "Domain has many hyphens/numbers."
    });
    suspiciousParts.push("Hyphens/numbers");
  }

  if (port !== null && ![80, 443, 8080, 8443].includes(port)) {
    findings.push({
      key: "uncommon_port",
      label: "URL structure anomaly",
      score: 56,
      detail: `URL uses uncommon port ${port}.`
    });
    suspiciousParts.push(`Port ${port}`);
  }

  const entropy = entropyRiskScore(hostname);
  if (entropy >= 55) {
    findings.push({
      key: "high_entropy",
      label: "URL structure anomaly",
      score: Math.min(90, entropy),
      detail: "Domain appears random or machine-generated."
    });
  }

  const base64Count = suspiciousBase64ParamCount(parsed);
  if (base64Count > 0) {
    findings.push({
      key: "base64_params",
      label: "URL structure anomaly",
      score: 48,
      detail: "URL contains base64-like encoded parameters."
    });
    suspiciousParts.push("Encoded params");
  }

  if (hasZeroWidthChars(linkText)) {
    findings.push({
      key: "zero_width_text",
      label: "URL structure anomaly",
      score: 55,
      detail: "Visible text contains hidden zero-width characters."
    });
  }

  const visibleLooksLikeUrl = /\b[a-z0-9.-]+\.[a-z]{2,}\b/i.test(linkText);
  if (visibleLooksLikeUrl) {
    const textDomainMatch = linkText.match(/\b([a-z0-9.-]+\.[a-z]{2,})\b/i);
    const visibleDomain = textDomainMatch?.[1]?.toLowerCase();
    if (visibleDomain && !hostname.includes(visibleDomain)) {
      findings.push({
        key: "text_href_mismatch",
        label: "Suspicious redirect",
        score: 72,
        detail: `Visible link text differs from destination (${visibleDomain} vs ${hostname}).`
      });
      suspiciousParts.push("Text/href mismatch");
    }
  }

  const score = Math.min(
    100,
    findings.reduce((sum, finding) => sum + finding.score * 0.2, 0)
  );

  return { findings, score, suspiciousParts };
}
