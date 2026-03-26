import { HoverDetector } from "./hoverDetector";
import { hideRiskPopup, renderRiskPopup } from "./popupRenderer";
import { getLatestEmailSignals, startEmailScanner } from "./emailScanner";
import { defaultSettings, getSettings } from "../shared/storage";
import type { ExtensionSettings, PageSignalSnapshot, RiskCategory, RiskResult } from "../shared/types";

let settings: ExtensionSettings = defaultSettings;
let lowestScoreSeen = 100;
let latestPageSignals: PageSignalSnapshot | undefined;

function isTemporarilyBlockedHost(): boolean {
  const host = location.hostname.toLowerCase();
  return host.includes("mail.google.com") || host.includes("outlook.live.com") || host.includes("outlook.office.com");
}

function categoryFromScore(score: number): RiskCategory {
  if (score >= 90) {
    return "safe";
  }
  if (score >= 50) {
    return "suspicious";
  }
  return "phishing";
}

async function updatePageRisk(result: RiskResult) {
  lowestScoreSeen = Math.min(lowestScoreSeen, result.score);
  await chrome.runtime.sendMessage({
    type: "SET_PAGE_RISK",
    score: lowestScoreSeen,
    category: categoryFromScore(lowestScoreSeen)
  });
}

async function syncPageSignals() {
  // Emergency safe mode: disable page DOM scanning for performance.
  latestPageSignals = undefined;
}

async function syncSettings() {
  try {
    const response = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
    if (response?.ok) {
      settings = response.settings;
      return;
    }
  } catch {
    // Fall back to local defaults on transient runtime errors.
  }
  settings = await getSettings();
}

const detector = new HoverDetector({
  getEnabled: () => true,
  getSilentMode: () => false,
  getExclusions: () => settings.exclusionDomains,
  getPageSignals: () => latestPageSignals,
  getEmailSignals: () => getLatestEmailSignals(),
  onResult: (result, context) => {
    renderRiskPopup(result, context.x, context.y, settings.compactMode);
    void updatePageRisk(result);
    void chrome.runtime.sendMessage({ type: "RECORD_COUNTER", counter: "warningsShown" });
    for (const reason of result.topReasons) {
      void chrome.runtime.sendMessage({ type: "RECORD_COUNTER", counter: "warningsShown", ruleKey: reason.key });
    }
  },
  onHide: () => {
    hideRiskPopup();
    void chrome.runtime.sendMessage({ type: "RECORD_COUNTER", counter: "warningsDismissed" });
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.settings) {
    const incoming = changes.settings.newValue as ExtensionSettings | undefined;
    if (incoming) {
      settings = { ...settings, ...incoming };
    }
  }
});

void (async () => {
  if (isTemporarilyBlockedHost()) {
    return;
  }
  try {
    await syncSettings();
    await syncPageSignals();
  } catch {
    settings = defaultSettings;
  }
  detector.start();
  startEmailScanner(() => true);
})();
