const BANNER_ID = "__phishing_shield_email_banner__";

export function hideBanner() {
  const banner = document.getElementById(BANNER_ID);
  if (banner) {
    banner.remove();
  }
}

export function showBanner(message: string) {
  let banner = document.getElementById(BANNER_ID);
  if (!banner) {
    banner = document.createElement("div");
    banner.id = BANNER_ID;
    banner.style.position = "fixed";
    banner.style.right = "16px";
    banner.style.bottom = "16px";
    banner.style.zIndex = "2147483647";
    banner.style.background = "#3b0f10";
    banner.style.color = "#fee2e2";
    banner.style.padding = "10px 12px";
    banner.style.border = "1px solid #ef4444";
    banner.style.borderRadius = "8px";
    banner.style.fontSize = "12px";
    banner.style.maxWidth = "420px";
    banner.style.lineHeight = "1.4";
    document.documentElement.appendChild(banner);
  }
  banner.textContent = message;
}
