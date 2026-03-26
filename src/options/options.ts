import type { ExtensionSettings } from "../shared/types";
import { privacyNoticeText } from "./privacy";

const silentMode = document.getElementById("silentMode") as HTMLInputElement;
const compactMode = document.getElementById("compactMode") as HTMLInputElement;
const localOnlyMode = document.getElementById("localOnlyMode") as HTMLInputElement;
const strictnessProfile = document.getElementById("strictnessProfile") as HTMLSelectElement;
const exclusions = document.getElementById("exclusions") as HTMLTextAreaElement;
const trustedDomains = document.getElementById("trustedDomains") as HTMLTextAreaElement;
const repEnabled = document.getElementById("repEnabled") as HTMLInputElement;
const repSafeBrowsing = document.getElementById("repSafeBrowsing") as HTMLInputElement;
const repVirusTotal = document.getElementById("repVirusTotal") as HTMLInputElement;
const repPhishTank = document.getElementById("repPhishTank") as HTMLInputElement;
const repOpenPhish = document.getElementById("repOpenPhish") as HTMLInputElement;
const repUrlHaus = document.getElementById("repUrlHaus") as HTMLInputElement;
const safeBrowsing = document.getElementById("safeBrowsing") as HTMLInputElement;
const virusTotal = document.getElementById("virusTotal") as HTMLInputElement;
const ipQualityScore = document.getElementById("ipQualityScore") as HTMLInputElement;
const saveButton = document.getElementById("save") as HTMLButtonElement;
const clearCache = document.getElementById("clearCache") as HTMLButtonElement;
const wipeData = document.getElementById("wipeData") as HTMLButtonElement;
const privacyText = document.getElementById("privacyText") as HTMLDivElement;
const status = document.getElementById("status") as HTMLSpanElement;

function setStatus(text: string) {
  status.textContent = text;
  window.setTimeout(() => {
    if (status.textContent === text) {
      status.textContent = "";
    }
  }, 2200);
}

async function load() {
  const response = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
  if (!response?.ok) {
    return;
  }
  const settings = response.settings as ExtensionSettings;
  silentMode.checked = settings.silentMode;
  compactMode.checked = settings.compactMode;
  localOnlyMode.checked = settings.localOnlyMode;
  strictnessProfile.value = settings.strictnessProfile;
  exclusions.value = settings.exclusionDomains.join(", ");
  trustedDomains.value = settings.trustedDomains.join(", ");
  repEnabled.checked = settings.reputationProviders.enabled;
  repSafeBrowsing.checked = settings.reputationProviders.safeBrowsing;
  repVirusTotal.checked = settings.reputationProviders.virusTotal;
  repPhishTank.checked = settings.reputationProviders.phishTank;
  repOpenPhish.checked = settings.reputationProviders.openPhish;
  repUrlHaus.checked = settings.reputationProviders.urlHaus;
  safeBrowsing.value = settings.apiKeys.safeBrowsing;
  virusTotal.value = settings.apiKeys.virusTotal;
  ipQualityScore.value = settings.apiKeys.ipQualityScore;
  privacyText.textContent = privacyNoticeText();
}

saveButton.addEventListener("click", async () => {
  const domains = exclusions.value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  const trusted = trustedDomains.value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  await chrome.runtime.sendMessage({
    type: "UPDATE_SETTINGS",
    settings: {
      silentMode: silentMode.checked,
      compactMode: compactMode.checked,
      localOnlyMode: localOnlyMode.checked,
      strictnessProfile: strictnessProfile.value as ExtensionSettings["strictnessProfile"],
      exclusionDomains: domains,
      trustedDomains: trusted,
      reputationProviders: {
        enabled: repEnabled.checked,
        safeBrowsing: repSafeBrowsing.checked,
        virusTotal: repVirusTotal.checked,
        phishTank: repPhishTank.checked,
        openPhish: repOpenPhish.checked,
        urlHaus: repUrlHaus.checked
      },
      apiKeys: {
        safeBrowsing: safeBrowsing.value.trim(),
        virusTotal: virusTotal.value.trim(),
        ipQualityScore: ipQualityScore.value.trim()
      }
    }
  });
  setStatus("Settings saved.");
});

clearCache.addEventListener("click", async () => {
  const response = await chrome.runtime.sendMessage({ type: "CLEAR_CACHE" });
  const cleared = response?.cleared ?? 0;
  setStatus(`Cache cleared (${cleared} entries).`);
});

wipeData.addEventListener("click", async () => {
  await chrome.storage.local.clear();
  setStatus("All local data deleted.");
  await load();
});

void load();
