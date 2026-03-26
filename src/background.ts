import { checkReputation } from "./core/reputation";
import { scoreUrl } from "./core/scoring";
import { getHostname, isShortenerHostname, normalizeUrl, resolveUrlWithRedirectCount, sha256, sameDomain } from "./core/urlUtils";
import {
  CACHE_TTL_MS,
  defaultCounters,
  defaultSettings,
  getCacheKey,
  getCountersKey,
  getPageRiskKey,
  getPageSignalsKey,
  getSettings,
  setSettings
} from "./shared/storage";
import type { CachedRiskEntry, LocalCounters, RuntimeRequest } from "./shared/types";

const sessionAllowlist = new Set<string>();

async function getCachedResult(hash: string) {
  const key = getCacheKey(hash);
  const stored = await chrome.storage.local.get(key);
  const entry = stored[key] as CachedRiskEntry | undefined;
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= Date.now()) {
    await chrome.storage.local.remove(key);
    return null;
  }
  return entry.value;
}

async function setCachedResult(hash: string, value: CachedRiskEntry["value"]) {
  const key = getCacheKey(hash);
  const entry: CachedRiskEntry = {
    hash,
    value,
    expiresAt: Date.now() + CACHE_TTL_MS
  };
  await chrome.storage.local.set({ [key]: entry });
}

async function getCounters(): Promise<LocalCounters> {
  const key = getCountersKey();
  const stored = await chrome.storage.local.get(key);
  return { ...defaultCounters, ...(stored[key] as LocalCounters | undefined) };
}

async function updateCounters(
  counter:
    | "warningsShown"
    | "warningsDismissed"
    | "warningsClickedThrough"
    | "domainsAllowlisted"
    | "falsePositiveReports",
  ruleKey?: string
) {
  const key = getCountersKey();
  const current = await getCounters();
  const next: LocalCounters = {
    ...current,
    [counter]: current[counter] + 1,
    triggeredRules: { ...current.triggeredRules }
  };
  if (ruleKey) {
    next.triggeredRules[ruleKey] = (next.triggeredRules[ruleKey] ?? 0) + 1;
  }
  await chrome.storage.local.set({ [key]: next });
}

async function analyzeUrl(request: Extract<RuntimeRequest, { type: "ANALYZE_URL" }>) {
  const rawUrl = request.url;
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) {
    return { ok: false as const, error: "Unsupported URL format." };
  }

  const initialHostname = getHostname(normalized);
  if (!initialHostname) {
    return { ok: false as const, error: "Could not parse URL host." };
  }

  const settings = await getSettings();

  if (sameDomain(initialHostname, settings.trustedDomains) || sessionAllowlist.has(initialHostname)) {
    const safeResult = scoreUrl({ url: normalized });
    return {
      ok: true as const,
      result: {
        ...safeResult,
        score: 100,
        category: "safe" as const,
        badge: "safe" as const,
        explanation: "This domain is trusted by your allowlist.",
        source: "computed" as const
      }
    };
  }

  const resolution = isShortenerHostname(initialHostname)
    ? await resolveUrlWithRedirectCount(normalized)
    : { finalUrl: normalized, redirectCount: 0 };
  const expandedUrl = resolution.finalUrl;
  const hash = await sha256(expandedUrl);
  const cached = await getCachedResult(hash);
  if (cached) {
    return { ok: true as const, result: { ...cached, source: "cache" as const } };
  }

  const reputation = await checkReputation(expandedUrl, settings);
  const pageSignalsFromStore = request.pageSignals
    ? request.pageSignals
    : ((await chrome.storage.local.get(getPageSignalsKey()))[getPageSignalsKey()] as
        | Extract<RuntimeRequest, { type: "SET_PAGE_SIGNALS" }>["pageSignals"]
        | undefined);
  const scored = scoreUrl({
    url: expandedUrl,
    linkText: request.linkText,
    pageSignals: pageSignalsFromStore,
    emailSignals: request.emailSignals,
    redirectCount: resolution.redirectCount,
    reputationScore: reputation.score,
    reputationFindings: reputation.findings
  });
  if (settings.strictnessProfile === "strict" || settings.strictnessProfile === "enterprise") {
    scored.score = Math.max(0, scored.score - 8);
  } else if (settings.strictnessProfile === "student") {
    scored.score = Math.min(100, scored.score + 5);
  }
  await setCachedResult(hash, scored);
  return { ok: true as const, result: { ...scored, source: "computed" as const } };
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.local.set({ settings: defaultSettings, [getCountersKey()]: defaultCounters });
});

chrome.runtime.onMessage.addListener((request: RuntimeRequest, _sender, sendResponse) => {
  void (async () => {
    try {
      if (request.type === "ANALYZE_URL") {
        sendResponse(await analyzeUrl(request));
        return;
      }

      if (request.type === "GET_SETTINGS") {
        const settings = await getSettings();
        sendResponse({ ok: true, settings });
        return;
      }

      if (request.type === "UPDATE_SETTINGS") {
        const settings = await setSettings(request.settings);
        sendResponse({ ok: true, settings });
        return;
      }

      if (request.type === "CLEAR_CACHE") {
        const all = await chrome.storage.local.get(null);
        const cacheKeys = Object.keys(all).filter((key) => key.startsWith("urlCache:"));
        if (cacheKeys.length > 0) {
          await chrome.storage.local.remove(cacheKeys);
        }
        sendResponse({ ok: true, cleared: cacheKeys.length });
        return;
      }

      if (request.type === "TRUST_DOMAIN") {
        const settings = await getSettings();
        const trustedDomains = Array.from(new Set([...settings.trustedDomains, request.domain.toLowerCase()]));
        await setSettings({ trustedDomains });
        await updateCounters("domainsAllowlisted");
        sendResponse({ ok: true, trustedDomains });
        return;
      }

      if (request.type === "SESSION_ALLOW_DOMAIN") {
        sessionAllowlist.add(request.domain.toLowerCase());
        await updateCounters("warningsClickedThrough");
        sendResponse({ ok: true });
        return;
      }

      if (request.type === "REPORT_FALSE_POSITIVE") {
        await updateCounters("falsePositiveReports");
        sendResponse({ ok: true });
        return;
      }

      if (request.type === "RECORD_COUNTER") {
        await updateCounters(request.counter, request.ruleKey);
        sendResponse({ ok: true });
        return;
      }

      if (request.type === "GET_COUNTERS") {
        sendResponse({ ok: true, counters: await getCounters() });
        return;
      }

      if (request.type === "GET_PAGE_RISK") {
        const key = getPageRiskKey();
        const stored = await chrome.storage.local.get(key);
        sendResponse({
          ok: true,
          pageRisk: stored[key] ?? { score: 100, category: "safe" }
        });
        return;
      }

      if (request.type === "SET_PAGE_SIGNALS") {
        const key = getPageSignalsKey();
        await chrome.storage.local.set({ [key]: request.pageSignals });
        sendResponse({ ok: true });
        return;
      }

      if (request.type === "SET_PAGE_RISK") {
        const key = getPageRiskKey();
        await chrome.storage.local.set({
          [key]: {
            score: request.score,
            category: request.category,
            updatedAt: Date.now()
          }
        });
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ ok: false, error: "Unknown request type." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown background error";
      sendResponse({ ok: false, error: message });
    }
  })();

  return true;
});
