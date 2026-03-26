import type { EmailSignalSnapshot, PageSignalSnapshot } from "../shared/types";
import { getHostname, normalizeUrl, sameDomain } from "../core/urlUtils";
import type { RiskResult } from "../shared/types";

interface HoverContext {
  x: number;
  y: number;
}

export interface HoverDetectorOptions {
  getEnabled: () => boolean;
  getSilentMode: () => boolean;
  getExclusions: () => string[];
  getPageSignals: () => PageSignalSnapshot | undefined;
  getEmailSignals: () => EmailSignalSnapshot | undefined;
  onResult: (result: RiskResult, context: HoverContext) => void;
  onHide: () => void;
}

function findAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  return target.closest("a[href]");
}

function getEffectiveHref(anchor: HTMLAnchorElement): string {
  const safeRedirect = anchor.getAttribute("data-saferedirecturl");
  if (safeRedirect && /^https?:\/\//i.test(safeRedirect)) {
    return safeRedirect;
  }
  return anchor.href;
}

function shouldIgnoreUrl(url: string, exclusions: string[]): boolean {
  const normalized = normalizeUrl(url);
  if (!normalized) {
    return true;
  }
  const hostname = getHostname(normalized);
  if (!hostname) {
    return true;
  }
  return sameDomain(hostname, exclusions);
}

export class HoverDetector {
  private timerId: number | null = null;
  private activeAnchor: HTMLAnchorElement | null = null;
  private lastContext: HoverContext = { x: 0, y: 0 };

  constructor(private readonly options: HoverDetectorOptions) {}

  start() {
    document.addEventListener("mouseover", this.handleMouseOver, true);
    document.addEventListener("mouseout", this.handleMouseOut, true);
  }

  stop() {
    document.removeEventListener("mouseover", this.handleMouseOver, true);
    document.removeEventListener("mouseout", this.handleMouseOut, true);
    this.clearTimer();
  }

  private handleMouseOver = (event: MouseEvent) => {
    if (!this.options.getEnabled()) {
      return;
    }

    const anchor = findAnchor(event.target);
    if (!anchor) {
      return;
    }
    const href = getEffectiveHref(anchor);
    if (!href || anchor.getAttribute("href")?.startsWith("#")) {
      return;
    }

    if (shouldIgnoreUrl(href, this.options.getExclusions())) {
      return;
    }

    if (this.activeAnchor === anchor && this.timerId !== null) {
      // Avoid resetting debounce while pointer moves inside the same link.
      return;
    }
    this.activeAnchor = anchor;
    this.lastContext = { x: event.clientX, y: event.clientY };
    this.clearTimer();
    this.timerId = window.setTimeout(() => {
      void this.analyzeAnchor(anchor, this.lastContext);
    }, 500);
  };

  private handleMouseOut = (event: MouseEvent) => {
    const anchor = findAnchor(event.target);
    if (!anchor || anchor !== this.activeAnchor) {
      return;
    }
    const nextAnchor = findAnchor(event.relatedTarget);
    if (nextAnchor && nextAnchor === anchor) {
      // Pointer moved within the same anchor subtree; keep debounce active.
      return;
    }
    this.clearTimer();
    this.activeAnchor = null;
    this.options.onHide();
  };

  private clearTimer() {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private async analyzeAnchor(anchor: HTMLAnchorElement, context: HoverContext) {
    if (anchor !== this.activeAnchor) {
      return;
    }

    const targetUrl = getEffectiveHref(anchor);
    let response: unknown;
    try {
      response = await chrome.runtime.sendMessage({
        type: "ANALYZE_URL",
        url: targetUrl,
        linkText: (anchor.textContent ?? "").trim(),
        pageUrl: location.href,
        pageSignals: this.options.getPageSignals(),
        emailSignals: this.options.getEmailSignals()
      });
    } catch {
      return;
    }

    if (!(response as { ok?: boolean })?.ok) {
      return;
    }

    const result = (response as { result: RiskResult }).result;
    if (this.options.getSilentMode() && result.score >= 90) {
      this.options.onHide();
      return;
    }

    this.options.onResult(result, context);
  }
}
