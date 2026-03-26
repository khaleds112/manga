import { cleanedUrlString, sha256 } from "./urlUtils";
import type { ExtensionSettings, SignalFinding } from "../shared/types";

interface ReputationResult {
  score: number;
  findings: SignalFinding[];
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 1800): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkReputation(url: string, settings: ExtensionSettings): Promise<ReputationResult> {
  if (settings.localOnlyMode || !settings.reputationProviders.enabled) {
    return { score: 0, findings: [] };
  }

  const findings: SignalFinding[] = [];
  const hashed = await sha256(cleanedUrlString(url));

  if (settings.reputationProviders.safeBrowsing && settings.apiKeys.safeBrowsing) {
    try {
      const response = await fetchWithTimeout(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(settings.apiKeys.safeBrowsing)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: { clientId: "phishing-shield", clientVersion: "0.2.0" },
            threatInfo: {
              threatTypes: ["MALWARE", "SOCIAL_ENGINEERING"],
              platformTypes: ["ANY_PLATFORM"],
              threatEntryTypes: ["URL"],
              threatEntries: [{ url }]
            }
          })
        }
      );
      if (response.ok) {
        const data = (await response.json()) as { matches?: unknown[] };
        if (Array.isArray(data.matches) && data.matches.length > 0) {
          findings.push({
            key: "safe_browsing_hit",
            label: "Reputation warning",
            score: 90,
            detail: "Google Safe Browsing reports this URL as risky."
          });
        }
      }
    } catch {
      // Ignore provider failures.
    }
  }

  if (settings.reputationProviders.virusTotal && settings.apiKeys.virusTotal) {
    try {
      const response = await fetchWithTimeout(`https://www.virustotal.com/api/v3/urls/${hashed}`, {
        headers: {
          "x-apikey": settings.apiKeys.virusTotal
        }
      });
      if (response.ok) {
        const data = (await response.json()) as {
          data?: { attributes?: { last_analysis_stats?: { malicious?: number; suspicious?: number } } };
        };
        const malicious = data.data?.attributes?.last_analysis_stats?.malicious ?? 0;
        const suspicious = data.data?.attributes?.last_analysis_stats?.suspicious ?? 0;
        if (malicious > 0 || suspicious > 0) {
          findings.push({
            key: "virustotal_hit",
            label: "Reputation warning",
            score: Math.min(95, 45 + malicious * 10 + suspicious * 5),
            detail: "VirusTotal reports malicious or suspicious detections."
          });
        }
      }
    } catch {
      // Ignore provider failures.
    }
  }

  // Placeholders for provider toggles without requiring keys yet.
  if (settings.reputationProviders.phishTank) {
    findings.push({
      key: "phishtank_enabled_hint",
      label: "Reputation warning",
      score: 0,
      detail: "PhishTank lookup is enabled (integration placeholder active)."
    });
  }
  if (settings.reputationProviders.openPhish) {
    findings.push({
      key: "openphish_enabled_hint",
      label: "Reputation warning",
      score: 0,
      detail: "OpenPhish lookup is enabled (integration placeholder active)."
    });
  }
  if (settings.reputationProviders.urlHaus) {
    findings.push({
      key: "urlhaus_enabled_hint",
      label: "Reputation warning",
      score: 0,
      detail: "URLhaus lookup is enabled (integration placeholder active)."
    });
  }

  const score = Math.min(100, findings.reduce((sum, finding) => sum + finding.score * 0.55, 0));
  return { score, findings: findings.filter((f) => f.score > 0) };
}
