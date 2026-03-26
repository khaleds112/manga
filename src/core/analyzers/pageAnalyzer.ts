import { analyzePageSignals } from "../pageSignals";
import type { PageSignalSnapshot } from "../../shared/types";

export function runPageAnalyzer(snapshot?: PageSignalSnapshot) {
  return analyzePageSignals(snapshot);
}
