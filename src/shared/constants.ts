export const SUSPICIOUS_TLDS = new Set([
  "zip",
  "mov",
  "click",
  "top",
  "gq",
  "tk",
  "work",
  "country",
  "support",
  "help"
]);

export const HIGH_VALUE_BRANDS = [
  "paypal",
  "google",
  "microsoft",
  "apple",
  "amazon",
  "bank",
  "chase",
  "outlook",
  "gmail",
  "coinbase",
  "meta"
];

export const BRAND_ACTION_KEYWORDS = ["login", "account", "verify", "update", "reset", "security", "support"];

export const PHISHING_URGENCY_PHRASES = [
  "urgent",
  "verify now",
  "account suspended",
  "immediate action required",
  "payment failed",
  "gift card",
  "wire transfer",
  "invoice due"
];

export const NEWSLETTER_HINTS = ["unsubscribe", "view in browser", "preferences", "promotion"];

export const ATTACHMENT_RISK_EXTENSIONS = [".html", ".zip", ".iso", ".docm", ".xlsm", ".js", ".lnk"];
