type PageRisk = { score: number; category: "safe" | "suspicious" | "phishing" };

const enabledToggle = document.getElementById("enabled") as HTMLInputElement;
const riskPill = document.getElementById("riskPill") as HTMLSpanElement;
const openSettings = document.getElementById("openSettings") as HTMLAnchorElement;
const trustCurrent = document.getElementById("trustCurrent") as HTMLButtonElement;
const reportFalsePositive = document.getElementById("reportFalsePositive") as HTMLButtonElement;
const counterSummary = document.getElementById("counterSummary") as HTMLSpanElement;

function pillStyle(category: PageRisk["category"]) {
  if (category === "phishing") {
    return { text: "Danger", bg: "#7f1d1d", color: "#fee2e2" };
  }
  if (category === "suspicious") {
    return { text: "Caution", bg: "#78350f", color: "#fef3c7" };
  }
  return { text: "Safe", bg: "#14532d", color: "#dcfce7" };
}

async function currentTabHostname(): Promise<string | null> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const activeUrl = tabs[0]?.url;
    if (!activeUrl) {
      return null;
    }
    return new URL(activeUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function load() {
  const settingsResp = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
  if (settingsResp?.ok) {
    enabledToggle.checked = true;
    enabledToggle.disabled = true;
  }

  const riskResp = await chrome.runtime.sendMessage({ type: "GET_PAGE_RISK" });
  const pageRisk = (riskResp?.pageRisk ?? { score: 100, category: "safe" }) as PageRisk;
  const style = pillStyle(pageRisk.category);
  riskPill.textContent = `${style.text} (${pageRisk.score})`;
  riskPill.style.background = style.bg;
  riskPill.style.color = style.color;

  const countersResp = await chrome.runtime.sendMessage({ type: "GET_COUNTERS" });
  if (countersResp?.ok) {
    const counters = countersResp.counters as {
      warningsShown: number;
      warningsDismissed: number;
      falsePositiveReports: number;
    };
    counterSummary.textContent = `Shown: ${counters.warningsShown} • Dismissed: ${counters.warningsDismissed} • Reports: ${counters.falsePositiveReports}`;
  }
}

openSettings.addEventListener("click", (event) => {
  event.preventDefault();
  chrome.runtime.openOptionsPage();
});

trustCurrent.addEventListener("click", async () => {
  const domain = await currentTabHostname();
  if (!domain) {
    return;
  }
  await chrome.runtime.sendMessage({ type: "TRUST_DOMAIN", domain });
});

reportFalsePositive.addEventListener("click", async () => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeUrl = tabs[0]?.url ?? "";
  await chrome.runtime.sendMessage({ type: "REPORT_FALSE_POSITIVE", url: activeUrl, reason: "toolbar_action" });
});

void load();
