const SHORTENER_DOMAINS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "rb.gy",
  "ow.ly",
  "rebrand.ly",
  "is.gd",
  "cutt.ly"
]);

const TRACKING_QUERY_KEYS = ["utm_", "fbclid", "gclid", "mc_cid", "mc_eid", "igshid"];
const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/;

export function normalizeUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if (!/^https?:$/.test(url.protocol)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function getHostname(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function getPort(rawUrl: string): number | null {
  try {
    const port = new URL(rawUrl).port;
    if (!port) {
      return null;
    }
    return Number(port);
  } catch {
    return null;
  }
}

export function isIpAddressHost(hostname: string): boolean {
  return (
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    /^[a-f0-9:]+$/i.test(hostname)
  );
}

export function hasPunycode(hostname: string): boolean {
  return hostname.includes("xn--");
}

export function hasAtSymbol(rawUrl: string): boolean {
  return rawUrl.includes("@");
}

export function hasZeroWidthChars(value: string): boolean {
  return ZERO_WIDTH_REGEX.test(value);
}

export function hasUnicodeConfusable(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 127 && /\p{Letter}/u.test(ch)) {
      return true;
    }
  }
  return false;
}

export function suspiciousBase64ParamCount(url: URL): number {
  let count = 0;
  for (const [, value] of url.searchParams) {
    if (/^[A-Za-z0-9+/]{20,}={0,2}$/.test(value)) {
      count += 1;
    }
  }
  return count;
}

export function isShortenerHostname(hostname: string): boolean {
  return SHORTENER_DOMAINS.has(hostname.toLowerCase());
}

export async function sha256(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function sameDomain(hostname: string, exclusions: string[]): boolean {
  return exclusions.some((entry) => {
    const needle = entry.trim().toLowerCase();
    if (!needle) {
      return false;
    }
    return hostname === needle || hostname.endsWith(`.${needle}`);
  });
}

export async function resolveShortUrl(url: string): Promise<string> {
  try {
    const response = await fetch(url, { method: "HEAD", redirect: "follow" });
    if (response.url) {
      return response.url;
    }
  } catch {
    // Keep original URL when expansion fails.
  }
  return url;
}

export interface RedirectResolution {
  finalUrl: string;
  redirectCount: number;
}

export async function resolveUrlWithRedirectCount(initialUrl: string): Promise<RedirectResolution> {
  let url = initialUrl;
  let redirects = 0;

  try {
    for (let i = 0; i < 4; i += 1) {
      const response = await fetch(url, { method: "HEAD", redirect: "manual" });
      const location = response.headers.get("location");
      if (!location || response.status < 300 || response.status >= 400) {
        break;
      }
      redirects += 1;
      url = new URL(location, url).toString();
    }
  } catch {
    // Keep best-effort result.
  }

  if (redirects === 0) {
    const fallback = await resolveShortUrl(initialUrl);
    return { finalUrl: fallback, redirectCount: fallback === initialUrl ? 0 : 1 };
  }

  return { finalUrl: url, redirectCount: redirects };
}

export function cleanedUrlString(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const toDelete: string[] = [];
    for (const [key] of parsed.searchParams) {
      if (TRACKING_QUERY_KEYS.some((prefix) => key.startsWith(prefix) || key === prefix)) {
        toDelete.push(key);
      }
    }
    for (const key of toDelete) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}
