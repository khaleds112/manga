export function privacyNoticeText(): string {
  return [
    "Local-only mode keeps analysis in your browser.",
    "No page content leaves your browser unless online reputation is enabled.",
    "Only URL hashes are cached for lookups where supported.",
    "You can disable cloud lookups and delete local data anytime."
  ].join(" ");
}
