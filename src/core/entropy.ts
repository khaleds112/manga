export function calculateShannonEntropy(input: string): number {
  if (!input) {
    return 0;
  }

  const freq = new Map<string, number>();
  for (const char of input) {
    freq.set(char, (freq.get(char) ?? 0) + 1);
  }

  let entropy = 0;
  const length = input.length;
  for (const count of freq.values()) {
    const probability = count / length;
    entropy -= probability * Math.log2(probability);
  }
  return entropy;
}

export function entropyRiskScore(hostname: string): number {
  const normalized = hostname.replace(/\./g, "").toLowerCase();
  const entropy = calculateShannonEntropy(normalized);

  if (entropy >= 4.2) {
    return 95;
  }
  if (entropy >= 3.8) {
    return 75;
  }
  if (entropy >= 3.5) {
    return 55;
  }
  if (entropy >= 3.2) {
    return 30;
  }
  return 10;
}
