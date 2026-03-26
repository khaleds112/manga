import type { ExtensionSettings, LocalCounters } from "./types";

const SETTINGS_KEY = "settings";
const PAGE_RISK_KEY = "pageRisk";
const PAGE_SIGNALS_KEY = "pageSignals";
const COUNTERS_KEY = "localCounters";
const CACHE_PREFIX = "urlCache:";

export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export const defaultSettings: ExtensionSettings = {
  enabled: true,
  silentMode: false,
  compactMode: true,
  localOnlyMode: true,
  exclusionDomains: [],
  trustedDomains: [],
  strictnessProfile: "normal",
  reputationProviders: {
    enabled: false,
    safeBrowsing: false,
    virusTotal: false,
    phishTank: false,
    openPhish: false,
    urlHaus: false
  },
  apiKeys: {
    safeBrowsing: "",
    virusTotal: "",
    ipQualityScore: ""
  }
};

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  const value = stored[SETTINGS_KEY] as ExtensionSettings | undefined;

  if (!value) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: defaultSettings });
    return defaultSettings;
  }

  return {
    ...defaultSettings,
    ...value,
    enabled: true,
    silentMode: false,
    apiKeys: {
      ...defaultSettings.apiKeys,
      ...(value.apiKeys ?? {})
    },
    exclusionDomains: Array.isArray(value.exclusionDomains) ? value.exclusionDomains : [],
    trustedDomains: Array.isArray(value.trustedDomains) ? value.trustedDomains : [],
    reputationProviders: {
      ...defaultSettings.reputationProviders,
      ...(value.reputationProviders ?? {})
    }
  };
}

export async function setSettings(partial: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next: ExtensionSettings = {
    ...current,
    ...partial,
    enabled: true,
    silentMode: false,
    apiKeys: {
      ...current.apiKeys,
      ...(partial.apiKeys ?? {})
    },
    exclusionDomains: partial.exclusionDomains ?? current.exclusionDomains,
    trustedDomains: partial.trustedDomains ?? current.trustedDomains,
    reputationProviders: {
      ...current.reputationProviders,
      ...(partial.reputationProviders ?? {})
    }
  };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

export function getCacheKey(hash: string): string {
  return `${CACHE_PREFIX}${hash}`;
}

export function getPageRiskKey(): string {
  return PAGE_RISK_KEY;
}

export function getPageSignalsKey(): string {
  return PAGE_SIGNALS_KEY;
}

export function getCountersKey(): string {
  return COUNTERS_KEY;
}

export const defaultCounters: LocalCounters = {
  warningsShown: 0,
  warningsDismissed: 0,
  warningsClickedThrough: 0,
  domainsAllowlisted: 0,
  falsePositiveReports: 0,
  triggeredRules: {}
};
