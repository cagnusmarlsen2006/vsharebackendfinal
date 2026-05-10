exports.validateSources = (sources = [], trustedDomains = []) => {
  if (sources.length === 0) {
    return {
      sourceScore: 0,
      sourceVerdict: "No Sources",
    };
  }

  if (trustedDomains.length === 0) {
    return {
      sourceScore: 50,
      sourceVerdict: "No Trusted Domains Provided",
    };
  }

  let score = 0;

  sources.forEach((url) => {
    if (trustedDomains.some((domain) => url.includes(domain))) {
      score++;
    }
  });

  const confidence = (score / sources.length) * 100;

  return {
    sourceScore: confidence,
    sourceVerdict:
      confidence > 70
        ? "Trusted"
        : confidence > 40
        ? "Mixed"
        : "Untrusted",
  };
};