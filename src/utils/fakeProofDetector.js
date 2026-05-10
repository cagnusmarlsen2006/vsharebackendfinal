/**
 * fakeProofDetector.js
 * Text-mining powered fake proof detection using Grok API
 * Covers: NER consistency, AI-generated text, anomaly detection, plagiarism
 * 
 * Install deps:
 *   npm install pdf-parse tesseract.js sharp compromise natural
 */

const pdfParse = require("pdf-parse");
const Tesseract = require("tesseract.js");
const natural = require("natural");
const compromise = require("compromise");

// ─── CONFIG ────────────────────────────────────────────────────────────────

const GROK_API_URL = "https://api.x.ai/v1/chat/completions";
const GROK_MODEL = "grok-beta"; // replace with your model string

const WEIGHTS = {
  nerConsistency: 0.25,   // Module 1: Information Extraction
  aiGenerated: 0.30,      // Module 3: Classification
  anomaly: 0.25,          // Module 4: Anomaly & Trend Detection
  plagiarism: 0.20,       // Module 1: Cosine similarity
};

// Suspicious phrases often found in fake documents
const SUSPICIOUS_PHRASES = [
  "hereby certify", "duly authorized", "as per records",
  "this is to confirm", "issued on behalf", "valid until further notice",
  "digitally signed", "authorized signatory"
];

// ─── TEXT EXTRACTION ────────────────────────────────────────────────────────

/**
 * Extract raw text from uploaded file buffer
 * @param {Buffer} fileBuffer
 * @param {string} mimeType  e.g. "application/pdf" | "image/png" | "text/plain"
 * @returns {Promise<string>}
 */
async function extractText(fileBuffer, mimeType) {
  if (mimeType === "application/pdf") {
    const data = await pdfParse(fileBuffer);
    return data.text;
  }

  if (mimeType.startsWith("image/")) {
    const { data: { text } } = await Tesseract.recognize(fileBuffer, "eng", {
      logger: () => {},
    });
    return text;
  }

  // Plain text / testimonials
  return fileBuffer.toString("utf8");
}

// ─── MODULE 1: NER CONSISTENCY CHECK ────────────────────────────────────────
// Syllabus ref: Module 1 — Named Entity Recognition, Relation Extraction

/**
 * Extract named entities and check internal consistency
 * Returns a suspicion score 0–100
 */
function checkNERConsistency(text) {
  const doc = compromise(text);
  const findings = [];

  // Extract dates
  const dates = doc.dates().out("array");
  // Extract person names
  const people = doc.people().out("array");
  // Extract organizations
  const orgs = doc.organizations().out("array");
  // Extract places
  const places = doc.places().out("array");

  let score = 0;

  // Check 1: Date anomalies — future issue dates on certificates
  const yearMatches = text.match(/\b(19|20)\d{2}\b/g) || [];
  const currentYear = new Date().getFullYear();
  const futureYears = yearMatches.filter(y => parseInt(y) > currentYear);
  if (futureYears.length > 0) {
    score += 40;
    findings.push(`Future dates detected: ${futureYears.join(", ")}`);
  }

  // Check 2: Inconsistent name formats (e.g., "Mr. John" in one place, "J. Doe" in another)
  if (people.length > 1) {
    const uniquePeople = [...new Set(people.map(p => p.toLowerCase().trim()))];
    if (uniquePeople.length > 3) {
      score += 20;
      findings.push(`Too many distinct name entities: ${uniquePeople.join(", ")}`);
    }
  }

  // Check 3: Missing expected entities for document type
  const hasBankKeywords = /account|balance|transaction|ifsc|swift/i.test(text);
  const hasCertKeywords = /certificate|issued|certify|board|university/i.test(text);

  if (hasBankKeywords && orgs.length === 0) {
    score += 25;
    findings.push("Bank document has no recognizable organization entity");
  }

  if (hasCertKeywords && (people.length === 0 || orgs.length === 0)) {
    score += 25;
    findings.push("Certificate missing person or organization entity");
  }

  // Check 4: Suspicious boilerplate phrases
  const foundPhrases = SUSPICIOUS_PHRASES.filter(p =>
    text.toLowerCase().includes(p)
  );
  if (foundPhrases.length > 2) {
    score += 15;
    findings.push(`Overuse of formal boilerplate: "${foundPhrases.join('", "')}"`);
  }

  return {
    score: Math.min(score, 100),
    entities: { dates, people, orgs, places },
    findings,
  };
}

// ─── MODULE 3: AI-GENERATED TEXT DETECTION ──────────────────────────────────
// Syllabus ref: Module 3 — Classification, Probabilistic classifiers

/**
 * Detect likely AI-generated text using statistical features:
 *  - Low perplexity proxy (low unique word ratio)
 *  - High sentence uniformity (all sentences similar length)
 *  - Unnaturally high formal word density
 */
function detectAIGeneratedText(text) {
  const tokenizer = new natural.WordTokenizer();
  const sentenceTokenizer = new natural.SentenceTokenizer();

  const words = tokenizer.tokenize(text.toLowerCase());
  const sentences = sentenceTokenizer.tokenize(text);
  const findings = [];

  let score = 0;

  // Feature 1: Lexical diversity (TTR — Type-Token Ratio)
  // AI text tends to have lower TTR due to repetition
  const uniqueWords = new Set(words);
  const ttr = uniqueWords.size / words.length;
  if (ttr < 0.45) {
    score += 30;
    findings.push(`Low lexical diversity (TTR: ${ttr.toFixed(2)}) — possible AI generation`);
  }

  // Feature 2: Sentence length uniformity
  // AI-generated text has very uniform sentence lengths
  if (sentences.length > 3) {
    const lengths = sentences.map(s => s.split(" ").length);
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance =
      lengths.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / lengths.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev < 4.0 && mean > 12) {
      score += 35;
      findings.push(
        `Unnaturally uniform sentence lengths (mean: ${mean.toFixed(1)}, stddev: ${stdDev.toFixed(1)})`
      );
    }
  }

  // Feature 3: Formal passive voice density
  const passiveMatches = text.match(/\b(is|are|was|were|been|being)\s+\w+ed\b/gi) || [];
  const passiveDensity = passiveMatches.length / sentences.length;
  if (passiveDensity > 1.5) {
    score += 25;
    findings.push(`High passive voice density (${passiveDensity.toFixed(2)} per sentence)`);
  }

  // Feature 4: Filler phrase detection common in AI
  const aiFillers = [
    "it is worth noting", "it should be noted", "it is important to",
    "needless to say", "as mentioned above", "in conclusion",
    "to summarize", "to begin with", "first and foremost"
  ];
  const foundFillers = aiFillers.filter(f => text.toLowerCase().includes(f));
  if (foundFillers.length >= 2) {
    score += 20;
    findings.push(`AI filler phrases detected: "${foundFillers.join('", "')}"`);
  }

  return {
    score: Math.min(score, 100),
    ttr: (uniqueWords.size / words.length).toFixed(3),
    findings,
  };
}

// ─── MODULE 4: ANOMALY & TREND DETECTION ────────────────────────────────────
// Syllabus ref: Module 4 — Anomaly & Trend Detection, Data Exploration

/**
 * Detect structural and formatting anomalies in text
 */
function detectAnomalies(text) {
  const findings = [];
  let score = 0;

  // Anomaly 1: Mixed encoding artifacts (sign of copy-paste from PDFs / image edits)
  const encodingArtifacts = (text.match(/[â€™â€œâ€]/g) || []).length;
  if (encodingArtifacts > 3) {
    score += 30;
    findings.push(`${encodingArtifacts} encoding artifacts — likely copy-paste from tampered source`);
  }

  // Anomaly 2: Inconsistent number formatting
  // e.g., mixing "1,000" and "1000" and "1.000" in the same doc
  const commaNumbers = (text.match(/\d{1,3}(,\d{3})+/g) || []).length;
  const plainNumbers = (text.match(/\b\d{4,}\b/g) || []).length;
  if (commaNumbers > 0 && plainNumbers > 0) {
    score += 20;
    findings.push("Inconsistent number formatting (formatted and unformatted mixed)");
  }

  // Anomaly 3: Inconsistent date formats
  const dateFormats = [];
  if (/\d{2}\/\d{2}\/\d{4}/.test(text)) dateFormats.push("DD/MM/YYYY");
  if (/\d{2}-\d{2}-\d{4}/.test(text)) dateFormats.push("DD-MM-YYYY");
  if (/\b\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}/i.test(text)) dateFormats.push("D Month YYYY");
  if (/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{4}/i.test(text)) dateFormats.push("Mon DD, YYYY");

  if (dateFormats.length > 1) {
    score += 25;
    findings.push(`Multiple date formats in one document: ${dateFormats.join(", ")}`);
  }

  // Anomaly 4: Unexpected language switches (e.g., Tamil characters in an English cert)
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasTamil = /[\u0B80-\u0BFF]/.test(text);
  const hasArabic = /[\u0600-\u06FF]/.test(text);
  const hasLatin = /[a-zA-Z]{10,}/.test(text);

  const scriptCount = [hasDevanagari, hasTamil, hasArabic, hasLatin].filter(Boolean).length;
  if (scriptCount > 1) {
    score += 20;
    findings.push("Multiple scripts detected — unexpected for a single-language document");
  }

  // Anomaly 5: Repetitive paragraph detection (copy-paste error)
  const paragraphs = text.split(/\n{2,}/).map(p => p.trim()).filter(p => p.length > 40);
  const uniqueParas = new Set(paragraphs);
  if (uniqueParas.size < paragraphs.length) {
    score += 30;
    findings.push(`${paragraphs.length - uniqueParas.size} duplicate paragraph(s) detected`);
  }

  return { score: Math.min(score, 100), findings };
}

// ─── MODULE 1: PLAGIARISM / COPY-PASTE DETECTION ────────────────────────────
// Syllabus ref: Module 1 — Unsupervised Information Extraction
// Syllabus ref: Module 2 — Feature Selection, Distance-based Clustering

/**
 * Cosine similarity between two texts using TF-IDF vectors
 * Use this to compare submitted proof against known templates
 */
function cosineSimilarity(textA, textB) {
  const TfIdf = natural.TfIdf;
  const tfidf = new TfIdf();
  tfidf.addDocument(textA);
  tfidf.addDocument(textB);

  const vectorA = {};
  const vectorB = {};

  tfidf.listTerms(0).forEach(item => (vectorA[item.term] = item.tfidf));
  tfidf.listTerms(1).forEach(item => (vectorB[item.term] = item.tfidf));

  const allTerms = new Set([...Object.keys(vectorA), ...Object.keys(vectorB)]);
  let dot = 0, magA = 0, magB = 0;

  allTerms.forEach(term => {
    const a = vectorA[term] || 0;
    const b = vectorB[term] || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  });

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

/**
 * Compare submitted text against a library of known templates
 * @param {string} text
 * @param {Array<{name: string, text: string}>} knownTemplates
 */
function detectPlagiarism(text, knownTemplates = []) {
  const findings = [];
  let score = 0;

  if (knownTemplates.length === 0) {
    // No templates available — use self-similarity within document
    const half = Math.floor(text.length / 2);
    const firstHalf = text.slice(0, half);
    const secondHalf = text.slice(half);
    const internalSimilarity = cosineSimilarity(firstHalf, secondHalf);
    if (internalSimilarity > 0.85) {
      score += 40;
      findings.push(`High internal repetition (similarity: ${(internalSimilarity * 100).toFixed(1)}%)`);
    }
    return { score, findings, similarities: [] };
  }

  const similarities = knownTemplates.map(template => {
    const sim = cosineSimilarity(text, template.text);
    return { name: template.name, similarity: sim };
  });

  similarities.sort((a, b) => b.similarity - a.similarity);
  const topMatch = similarities[0];

  if (topMatch.similarity > 0.85) {
    score = 90;
    findings.push(`Near-exact match with template "${topMatch.name}" (${(topMatch.similarity * 100).toFixed(1)}%)`);
  } else if (topMatch.similarity > 0.65) {
    score = 55;
    findings.push(`High similarity to template "${topMatch.name}" (${(topMatch.similarity * 100).toFixed(1)}%)`);
  } else if (topMatch.similarity > 0.45) {
    score = 25;
    findings.push(`Moderate similarity to "${topMatch.name}" (${(topMatch.similarity * 100).toFixed(1)}%)`);
  }

  return { score, findings, similarities };
}

// ─── GROK API: DEEP SYNTHESIS ────────────────────────────────────────────────

/**
 * Send structured evidence to Grok for final reasoning
 * Uses your existing Grok API key/setup
 */
async function grokDeepAnalysis(text, localEvidence, apiKey) {
  const evidenceSummary = [
    `NER issues: ${localEvidence.ner.findings.join("; ") || "none"}`,
    `AI-gen signals: ${localEvidence.aiGen.findings.join("; ") || "none"}`,
    `Anomalies: ${localEvidence.anomaly.findings.join("; ") || "none"}`,
    `Plagiarism: ${localEvidence.plagiarism.findings.join("; ") || "none"}`,
  ].join("\n");

  const prompt = `You are a document forensics expert. Analyze the following document text and pre-computed evidence for authenticity.

PRE-COMPUTED EVIDENCE:
${evidenceSummary}

DOCUMENT TEXT (first 1500 chars):
${text.slice(0, 1500)}

Respond ONLY with a valid JSON object in this exact format:
{
  "verdict": "AUTHENTIC" | "SUSPICIOUS" | "FAKE",
  "confidence": <0-100>,
  "reasoning": "<one paragraph explanation>",
  "red_flags": ["<flag1>", "<flag2>"],
  "recommendations": ["<action1>", "<action2>"]
}`;

  const response = await fetch(GROK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROK_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    }),
  });

  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content || "{}";

  try {
    // Strip markdown fences if present
    const clean = raw.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch {
    return {
      verdict: "SUSPICIOUS",
      confidence: 50,
      reasoning: "Grok response could not be parsed. Manual review recommended.",
      red_flags: [],
      recommendations: ["Review document manually"],
    };
  }
}

// ─── WEIGHTED SCORING ENGINE ─────────────────────────────────────────────────

function computeFinalScore(nerScore, aiGenScore, anomalyScore, plagiarismScore) {
  return Math.round(
    nerScore * WEIGHTS.nerConsistency +
    aiGenScore * WEIGHTS.aiGenerated +
    anomalyScore * WEIGHTS.anomaly +
    plagiarismScore * WEIGHTS.plagiarism
  );
}

function scoreToVerdict(score) {
  if (score < 40) return { label: "AUTHENTIC", risk: "low" };
  if (score < 70) return { label: "REVIEW REQUIRED", risk: "medium" };
  return { label: "LIKELY FAKE", risk: "high" };
}

// ─── MAIN ENTRY POINT ────────────────────────────────────────────────────────

/**
 * Full detection pipeline
 * 
 * @param {Buffer} fileBuffer        - File content as buffer
 * @param {string} mimeType          - MIME type of the file
 * @param {string} grokApiKey        - Your Grok API key
 * @param {Array}  knownTemplates    - Optional: [{name, text}] for plagiarism comparison
 * @returns {Promise<Object>}        - Full detection report
 * 
 * Example usage in Express:
 *   const report = await analyzeProof(req.file.buffer, req.file.mimetype, process.env.GROK_KEY);
 *   res.json(report);
 */
async function analyzeProof(fileBuffer, mimeType, grokApiKey, knownTemplates = []) {
  // Step 1: Extract text
  let extractedText;
  try {
    extractedText = await extractText(fileBuffer, mimeType);
  } catch (err) {
    return { error: `Text extraction failed: ${err.message}` };
  }

  if (!extractedText || extractedText.trim().length < 30) {
    return { error: "Document too short or unreadable for analysis" };
  }

  // Step 2: Run all local text mining modules in parallel
  const [nerResult, aiGenResult, anomalyResult, plagiarismResult] = await Promise.all([
    Promise.resolve(checkNERConsistency(extractedText)),
    Promise.resolve(detectAIGeneratedText(extractedText)),
    Promise.resolve(detectAnomalies(extractedText)),
    Promise.resolve(detectPlagiarism(extractedText, knownTemplates)),
  ]);

  // Step 3: Compute weighted score
  const finalScore = computeFinalScore(
    nerResult.score,
    aiGenResult.score,
    anomalyResult.score,
    plagiarismResult.score
  );

  const localVerdict = scoreToVerdict(finalScore);

  // Step 4: Send to Grok for deep synthesis
  let grokAnalysis = {};
  try {
    grokAnalysis = await grokDeepAnalysis(
      extractedText,
      { ner: nerResult, aiGen: aiGenResult, anomaly: anomalyResult, plagiarism: plagiarismResult },
      grokApiKey
    );
  } catch (err) {
    grokAnalysis = { error: `Grok analysis failed: ${err.message}` };
  }

  // Step 5: Return full report
  return {
    timestamp: new Date().toISOString(),
    finalScore,
    verdict: localVerdict,
    grokVerdict: grokAnalysis.verdict || "N/A",
    grokConfidence: grokAnalysis.confidence || null,
    grokReasoning: grokAnalysis.reasoning || null,
    redFlags: [
      ...nerResult.findings,
      ...aiGenResult.findings,
      ...anomalyResult.findings,
      ...plagiarismResult.findings,
      ...(grokAnalysis.red_flags || []),
    ],
    recommendations: grokAnalysis.recommendations || [],
    breakdown: {
      nerConsistency: { score: nerResult.score, entities: nerResult.entities },
      aiGenerated: { score: aiGenResult.score, ttr: aiGenResult.ttr },
      anomaly: { score: anomalyResult.score },
      plagiarism: { score: plagiarismResult.score, similarities: plagiarismResult.similarities },
    },
  };
}

module.exports = { analyzeProof, extractText, checkNERConsistency, detectAIGeneratedText, detectAnomalies, detectPlagiarism };