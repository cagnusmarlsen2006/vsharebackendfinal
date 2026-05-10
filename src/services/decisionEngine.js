exports.combineResults = (aiResult, sourceResult) => {
  let finalConfidence = aiResult.confidence;

  if (sourceResult.sourceScore > 70) {
    finalConfidence += 10;
  } else if (sourceResult.sourceScore < 30) {
    finalConfidence -= 15;
  }

  finalConfidence = Math.max(0, Math.min(100, finalConfidence));

  return {
    finalVerdict: aiResult.verdict,
    finalConfidence,
    aiReason: aiResult.reason,
    sourceVerdict: sourceResult.sourceVerdict,
  };
};