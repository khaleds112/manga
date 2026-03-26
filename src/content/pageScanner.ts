import type { PageSignalSnapshot } from "../shared/types";

function hasCreditCardPattern(field: HTMLInputElement): boolean {
  const joined = `${field.name} ${field.id} ${field.placeholder} ${field.autocomplete}`.toLowerCase();
  return /card|cvv|cvc|expiry|exp|payment/.test(joined);
}

function hasFullscreenOverlayLogin(): boolean {
  const candidates = Array.from(document.querySelectorAll("div,section,aside")) as HTMLElement[];
  return candidates.some((node) => {
    const style = getComputedStyle(node);
    const text = (node.textContent ?? "").toLowerCase();
    const looksLogin = /login|sign in|verify account|secure access/.test(text);
    const fixed = style.position === "fixed";
    const large = node.clientWidth > window.innerWidth * 0.75 && node.clientHeight > window.innerHeight * 0.6;
    const highZ = Number(style.zIndex || "0") >= 999;
    return fixed && large && highZ && looksLogin;
  });
}

function hasCrossDomainFormPost(): boolean {
  const forms = Array.from(document.querySelectorAll("form[action]")) as HTMLFormElement[];
  const currentHost = location.hostname.toLowerCase();
  return forms.some((form) => {
    try {
      const target = new URL(form.action, location.href);
      return target.hostname.toLowerCase() !== currentHost;
    } catch {
      return false;
    }
  });
}

function faviconTitleBrandMismatch(): boolean {
  const title = document.title.toLowerCase();
  const icon = (document.querySelector("link[rel*='icon']") as HTMLLinkElement | null)?.href ?? "";
  const host = location.hostname.toLowerCase();
  const titleBrand = title.match(/paypal|google|microsoft|apple|amazon|bank|coinbase/);
  if (!titleBrand) {
    return false;
  }
  const claim = titleBrand[0];
  return !host.includes(claim) && !icon.toLowerCase().includes(claim);
}

function copycatLoginPattern(): boolean {
  const text = document.body?.innerText?.toLowerCase() ?? "";
  const loginHints = /sign in|verify identity|account locked|security check/.test(text);
  const passwordInputs = document.querySelectorAll("input[type='password']").length;
  return loginHints && passwordInputs > 0;
}

function hiddenIframeCount(): number {
  const iframes = Array.from(document.querySelectorAll("iframe")) as HTMLIFrameElement[];
  return iframes.filter((frame) => {
    const style = getComputedStyle(frame);
    return style.display === "none" || style.visibility === "hidden" || frame.width === "0" || frame.height === "0";
  }).length;
}

function nonAnchorClickableCount(): number {
  const clickables = Array.from(document.querySelectorAll("div[onclick], span[onclick], button[data-href], [role='button']"));
  return clickables.length;
}

let previousHrefMap = new Map<Element, string>();
let dynamicHrefMutationDetected = false;

function scanDynamicHrefMutations() {
  const links = Array.from(document.querySelectorAll("a[href]"));
  const next = new Map<Element, string>();
  for (const link of links) {
    const href = (link as HTMLAnchorElement).href;
    const prev = previousHrefMap.get(link);
    if (prev && prev !== href) {
      dynamicHrefMutationDetected = true;
    }
    next.set(link, href);
  }
  previousHrefMap = next;
}

export function collectPageSignals(): PageSignalSnapshot {
  scanDynamicHrefMutations();
  const inputs = Array.from(document.querySelectorAll("input")) as HTMLInputElement[];
  const hasPasswordField = inputs.some((input) => input.type === "password");
  const hasCreditCardField = inputs.some((input) => hasCreditCardPattern(input));

  return {
    hasPasswordField,
    hasCreditCardField,
    hiddenIframeCount: hiddenIframeCount(),
    fullscreenOverlayLogin: hasFullscreenOverlayLogin(),
    crossDomainFormPost: hasCrossDomainFormPost(),
    faviconTitleBrandMismatch: faviconTitleBrandMismatch(),
    copycatLoginPattern: copycatLoginPattern(),
    dynamicHrefMutationDetected,
    nonAnchorClickableCount: nonAnchorClickableCount()
  };
}
