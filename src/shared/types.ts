export type RiskCategory = "safe" | "suspicious" | "phishing";
export type RiskBadge = "safe" | "caution" | "high_risk" | "unknown";

export type ReasonLabel =
  | "Brand impersonation"
  | "Suspicious redirect"
  | "Email urgency pattern"
  | "URL structure anomaly"
  | "Credential harvesting risk"
  | "Reputation warning";

export interface SignalFinding {
  key: string;
  label: ReasonLabel;
  score: number;
  detail: string;
}

export interface ExplainableBreakdown {
  reputation: number;
  domainAge: number;
  nlp: number;
  urlStructure: number;
  brandImpersonation: number;
  pageContext: number;
  emailContext: number;
}

export interface RiskResult {
  url: string;
  normalizedUrl: string;
  score: number;
  category: RiskCategory;
  badge: RiskBadge;
  confidence: number;
  domainAge: string;
  explanation: string;
  topReasons: SignalFinding[];
  breakdown: ExplainableBreakdown;
  cleanedUrl: {
    finalDomain: string;
    cleaned: string;
    suspiciousParts: string[];
    redirectCount: number;
  };
  source: "cache" | "computed";
  evaluatedAt: number;
}

export interface ScoreComponents {
  reputation: number;
  domainAge: number;
  nlp: number;
}

export interface ExtensionSettings {
  enabled: boolean;
  silentMode: boolean;
  compactMode: boolean;
  localOnlyMode: boolean;
  exclusionDomains: string[];
  trustedDomains: string[];
  strictnessProfile: "normal" | "strict" | "enterprise" | "student";
  reputationProviders: {
    enabled: boolean;
    safeBrowsing: boolean;
    virusTotal: boolean;
    phishTank: boolean;
    openPhish: boolean;
    urlHaus: boolean;
  };
  apiKeys: {
    safeBrowsing: string;
    virusTotal: string;
    ipQualityScore: string;
  };
}

export interface LocalCounters {
  warningsShown: number;
  warningsDismissed: number;
  warningsClickedThrough: number;
  domainsAllowlisted: number;
  falsePositiveReports: number;
  triggeredRules: Record<string, number>;
}

export interface CachedRiskEntry {
  hash: string;
  value: Omit<RiskResult, "source">;
  expiresAt: number;
}

export interface AnalyzeUrlRequest {
  type: "ANALYZE_URL";
  url: string;
  linkText?: string;
  pageUrl?: string;
  pageSignals?: PageSignalSnapshot;
  emailSignals?: EmailSignalSnapshot;
}

export interface AnalyzeUrlResponse {
  ok: true;
  result: RiskResult;
}

export interface AnalyzeUrlFailure {
  ok: false;
  error: string;
}

export interface GetSettingsRequest {
  type: "GET_SETTINGS";
}

export interface UpdateSettingsRequest {
  type: "UPDATE_SETTINGS";
  settings: Partial<ExtensionSettings>;
}

export interface ClearCacheRequest {
  type: "CLEAR_CACHE";
}

export interface TrustDomainRequest {
  type: "TRUST_DOMAIN";
  domain: string;
}

export interface SessionAllowDomainRequest {
  type: "SESSION_ALLOW_DOMAIN";
  domain: string;
}

export interface ReportFalsePositiveRequest {
  type: "REPORT_FALSE_POSITIVE";
  url: string;
  reason?: string;
}

export interface RecordCounterRequest {
  type: "RECORD_COUNTER";
  counter:
    | "warningsShown"
    | "warningsDismissed"
    | "warningsClickedThrough"
    | "domainsAllowlisted"
    | "falsePositiveReports";
  ruleKey?: string;
}

export interface GetCountersRequest {
  type: "GET_COUNTERS";
}

export interface SetPageSignalsRequest {
  type: "SET_PAGE_SIGNALS";
  pageSignals: PageSignalSnapshot;
}

export interface GetPageRiskRequest {
  type: "GET_PAGE_RISK";
}

export interface SetPageRiskRequest {
  type: "SET_PAGE_RISK";
  score: number;
  category: RiskCategory;
}

export interface PageSignalSnapshot {
  hasPasswordField: boolean;
  hasCreditCardField: boolean;
  hiddenIframeCount: number;
  fullscreenOverlayLogin: boolean;
  crossDomainFormPost: boolean;
  faviconTitleBrandMismatch: boolean;
  copycatLoginPattern: boolean;
  dynamicHrefMutationDetected: boolean;
  nonAnchorClickableCount: number;
}

export interface EmailSignalSnapshot {
  displayNameBrandPretend: boolean;
  replyToMismatch: boolean;
  urgencyPattern: boolean;
  impersonationPattern: boolean;
  attachmentRiskPattern: boolean;
  linkTextMismatchCount: number;
  newsletterLikely: boolean;
}

export type RuntimeRequest =
  | AnalyzeUrlRequest
  | GetSettingsRequest
  | UpdateSettingsRequest
  | ClearCacheRequest
  | TrustDomainRequest
  | SessionAllowDomainRequest
  | ReportFalsePositiveRequest
  | RecordCounterRequest
  | GetCountersRequest
  | SetPageSignalsRequest
  | GetPageRiskRequest
  | SetPageRiskRequest;
