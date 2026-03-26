import type { RiskResult } from "../shared/types";

const HOST_ID = "__phishing_shield_popup_host__";
const OFFSET_PX = 10;

function styleForScore(score: number) {
  if (score < 50) {
    return {
      bg: "#2b090b",
      border: "#ef4444",
      text: "#fee2e2",
      badge: "#ef4444"
    };
  }
  if (score < 90) {
    return {
      bg: "#2b2209",
      border: "#f59e0b",
      text: "#fef3c7",
      badge: "#f59e0b"
    };
  }
  return {
    bg: "#2b2209",
    border: "#10b981",
    text: "#d1fae5",
    badge: "#10b981"
  };
}

function getOrCreateHost(): ShadowRoot {
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement("div");
    host.id = HOST_ID;
    host.style.position = "fixed";
    host.style.left = "0px";
    host.style.top = "0px";
    host.style.zIndex = "2147483647";
    host.style.pointerEvents = "none";
    document.documentElement.appendChild(host);
  }

  if (!host.shadowRoot) {
    const shadow = host.attachShadow({ mode: "open" });
    const container = document.createElement("div");
    container.id = "panel";
    shadow.appendChild(container);
  }

  return host.shadowRoot as ShadowRoot;
}

function categoryText(category: RiskResult["category"]) {
  if (category === "phishing") {
    return "Phishing";
  }
  if (category === "suspicious") {
    return "Suspicious";
  }
  return "Safe";
}

export function hideRiskPopup() {
  const host = document.getElementById(HOST_ID);
  if (host) {
    host.style.display = "none";
  }
}

export function renderRiskPopup(result: RiskResult, x: number, y: number, compactMode: boolean) {
  let host = document.getElementById(HOST_ID);
  if (!host) {
    getOrCreateHost();
    host = document.getElementById(HOST_ID);
  }
  if (host) {
    host.style.display = "block";
    host.style.left = `${x + OFFSET_PX}px`;
    host.style.top = `${y + OFFSET_PX}px`;
  }

  const shadow = getOrCreateHost();
  const panel = shadow.getElementById("panel");
  if (!panel) {
    return;
  }

  const theme = styleForScore(result.score);
  panel.innerHTML = `
    <style>
      .card {
        width: 260px;
        background: ${theme.bg};
        border: 1px solid ${theme.border};
        border-radius: 10px;
        padding: 10px 12px;
        color: ${theme.text};
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        box-shadow: 0 10px 30px rgba(0,0,0,0.35);
      }
      .head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 6px;
      }
      .title {
        font-size: 12px;
        opacity: 0.9;
      }
      .badge {
        font-size: 11px;
        font-weight: 700;
        color: #111827;
        background: ${theme.badge};
        padding: 2px 8px;
        border-radius: 999px;
      }
      .score {
        font-size: 22px;
        font-weight: 700;
        margin-bottom: 2px;
      }
      .meta {
        font-size: 12px;
        opacity: 0.9;
        margin-top: 4px;
      }
      .explanation {
        font-size: 12px;
        margin-top: 8px;
        line-height: 1.4;
      }
      .reasons {
        font-size: 12px;
        margin-top: 8px;
        padding-left: 14px;
        display: ${compactMode ? "none" : "block"};
      }
      .metaGrid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin-top: 8px;
        font-size: 11px;
        display: ${compactMode ? "none" : "grid"};
      }
    </style>
    <div class="card">
      <div class="head">
        <div class="title">Link risk check</div>
        <div class="badge">${categoryText(result.category)}</div>
      </div>
      <div class="score">Risk score: ${result.score}</div>
      <div class="meta">Domain age: ${result.domainAge} • Confidence: ${result.confidence}%</div>
      <div class="explanation">${compactMode ? (result.topReasons[0]?.detail ?? result.explanation) : result.explanation}</div>
      <ul class="reasons">
        ${result.topReasons.map((reason) => `<li>${reason.label}</li>`).join("")}
      </ul>
      <div class="metaGrid">
        <div>Reputation: ${Math.round(result.breakdown.reputation)}</div>
        <div>URL: ${Math.round(result.breakdown.urlStructure)}</div>
        <div>Brand: ${Math.round(result.breakdown.brandImpersonation)}</div>
        <div>Page: ${Math.round(result.breakdown.pageContext)}</div>
        <div>Email: ${Math.round(result.breakdown.emailContext)}</div>
        <div>Redirects: ${result.cleanedUrl.redirectCount}</div>
      </div>
      <div class="meta">Cleaned URL: ${result.cleanedUrl.cleaned}</div>
    </div>
  `;
}
