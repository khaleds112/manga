import { analyzeBrandImpersonation } from "../brandImpersonation";
import { analyzeUrlStructure } from "../domainFeatures";

export function runUrlAnalyzer(url: string, linkText = "") {
  const structure = analyzeUrlStructure(url, linkText);
  const brand = analyzeBrandImpersonation(url);
  return {
    findings: [...structure.findings, ...brand.findings],
    structureScore: structure.score,
    brandScore: brand.score,
    suspiciousParts: structure.suspiciousParts
  };
}
