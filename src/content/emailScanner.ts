import { normalizeUrl } from "../core/urlUtils";
import { ATTACHMENT_RISK_EXTENSIONS, HIGH_VALUE_BRANDS, NEWSLETTER_HINTS, PHISHING_URGENCY_PHRASES } from "../shared/constants";
import type { EmailSignalSnapshot } from "../shared/types";
import { hideBanner, showBanner } from "./bannerRenderer";

function onGmail() {
  return location.hostname.includes("mail.google.com");
}

function onOutlook() {
  return location.hostname.includes("outlook.live.com") || location.hostname.includes("outlook.office.com");
}

function textContainsPhishingLanguage(text: string): boolean {
  const normalized = text.toLowerCase();
  return PHISHING_URGENCY_PHRASES.some((phrase) => normalized.includes(phrase));
}

function likelyNewsletter(text: string): boolean {
  const normalized = text.toLowerCase();
  return NEWSLETTER_HINTS.filter((phrase) => normalized.includes(phrase)).length >= 2;
}

function extractEmailAddress(text: string): string | null {
  const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0].toLowerCase() : null;
}

function senderMismatch(senderLabel: string, senderEmail: string | null): boolean {
  if (!senderEmail) {
    return false;
  }
  const localPart = senderEmail.split("@")[0];
  const simplifiedLabel = senderLabel.toLowerCase().replace(/\s+/g, "");
  return simplifiedLabel.length > 0 && !localPart.includes(simplifiedLabel.slice(0, 4));
}

function brandPretend(senderLabel: string, senderEmail: string | null): boolean {
  if (!senderEmail) {
    return false;
  }
  const senderDomain = senderEmail.split("@")[1] ?? "";
  const normalizedLabel = senderLabel.toLowerCase();
  return HIGH_VALUE_BRANDS.some((brand) => normalizedLabel.includes(brand) && !senderDomain.includes(brand));
}

function replyToMismatch(container: HTMLElement, senderEmail: string | null): boolean {
  if (!senderEmail) {
    return false;
  }
  const rawText = container.textContent ?? "";
  const replyTo = rawText.match(/reply-to[:\s]+([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i)?.[1]?.toLowerCase();
  if (!replyTo) {
    return false;
  }
  const senderDomain = senderEmail.split("@")[1] ?? "";
  const replyDomain = replyTo.split("@")[1] ?? "";
  return senderDomain !== replyDomain;
}

function attachmentRiskPattern(text: string): boolean {
  const normalized = text.toLowerCase();
  return ATTACHMENT_RISK_EXTENSIONS.some((ext) => normalized.includes(ext));
}

function impersonationPattern(text: string): boolean {
  const normalized = text.toLowerCase();
  return /from ceo|from hr|from microsoft|from google|from bank|executive request/.test(normalized);
}

function getEmailContainer(): HTMLElement | null {
  if (onGmail()) {
    return document.querySelector("div[role='main']") as HTMLElement | null;
  }
  if (onOutlook()) {
    return document.querySelector("div[role='main']") as HTMLElement | null;
  }
  return null;
}

function findSender(container: HTMLElement): { label: string; email: string | null } {
  if (onGmail()) {
    const labelNode = container.querySelector("span[email], h3 span");
    const label = labelNode?.textContent?.trim() ?? "";
    const emailAttr = (labelNode as HTMLElement | null)?.getAttribute("email");
    return { label, email: emailAttr?.toLowerCase() ?? extractEmailAddress(container.textContent ?? "") };
  }

  const senderNode =
    container.querySelector("[data-testid='message-sender']") ??
    container.querySelector("[aria-label*='From']");
  const senderText = senderNode?.textContent?.trim() ?? "";
  return { label: senderText, email: extractEmailAddress(senderText) };
}

async function scoreLinks(container: HTMLElement): Promise<number> {
  const links = Array.from(container.querySelectorAll("a[href]")) as HTMLAnchorElement[];
  let risky = 0;

  for (const link of links.slice(0, 6)) {
    const normalized = normalizeUrl(link.href);
    if (!normalized) {
      continue;
    }
    const host = new URL(normalized).hostname.toLowerCase();
    if (/\d{1,3}(\.\d{1,3}){3}/.test(host) || host.includes("xn--")) {
      risky += 1;
    }
  }
  return risky;
}
function linkTextMismatchCount(container: HTMLElement): number {
  const links = Array.from(container.querySelectorAll("a[href]")) as HTMLAnchorElement[];
  let count = 0;
  for (const link of links) {
    const text = (link.textContent ?? "").trim().toLowerCase();
    if (!text) {
      continue;
    }
    const destination = link.hostname.toLowerCase();
    const match = text.match(/\b([a-z0-9.-]+\.[a-z]{2,})\b/i);
    if (match?.[1] && !destination.includes(match[1].toLowerCase())) {
      count += 1;
    }
  }
  return count;
}

let latestSignals: EmailSignalSnapshot | undefined;

export function getLatestEmailSignals(): EmailSignalSnapshot | undefined {
  return latestSignals;
}

export function startEmailScanner(enabled: () => boolean) {
  // Emergency safe mode: disable heavy email DOM scanning to prevent
  // performance regressions on Gmail/Outlook. Hover checks remain active.
  void enabled;
  hideBanner();
  latestSignals = undefined;
}
