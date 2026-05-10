/**
 * routes/proofVerify.js
 * Drop-in Express route using fakeProofDetector
 * 
 * npm install express multer dotenv
 */

const express = require("express");
const multer = require("multer");
const { analyzeProof } = require("../fakeProofDetector");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const ALLOWED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
];

/**
 * POST /api/verify-proof
 * Body: multipart/form-data
 *   - file: the uploaded proof file
 *   - templates: (optional) JSON array of {name, text} for plagiarism comparison
 */
router.post("/verify-proof", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    if (!ALLOWED_TYPES.includes(req.file.mimetype)) {
      return res.status(400).json({
        error: `Unsupported file type: ${req.file.mimetype}`,
        allowed: ALLOWED_TYPES,
      });
    }

    let knownTemplates = [];
    if (req.body.templates) {
      try {
        knownTemplates = JSON.parse(req.body.templates);
      } catch {
        // Ignore malformed templates
      }
    }

    const report = await analyzeProof(
      req.file.buffer,
      req.file.mimetype,
      process.env.GROK_API_KEY,
      knownTemplates
    );

    // Add HTTP status based on verdict
    const status = report.verdict?.risk === "high" ? 422 : 200;
    return res.status(status).json(report);

  } catch (err) {
    console.error("Proof verification error:", err);
    return res.status(500).json({ error: "Internal verification error" });
  }
});

module.exports = router;

/* ── Example app.js integration ──────────────────────────────────────────────

const express = require("express");
const proofRoutes = require("./routes/proofVerify");
require("dotenv").config();      // GROK_API_KEY in .env

const app = express();
app.use(express.json());
app.use("/api", proofRoutes);
app.listen(3000, () => console.log("Running on :3000"));

── Example curl test ─────────────────────────────────────────────────────────

curl -X POST http://localhost:3000/api/verify-proof \
  -F "file=@./sample_certificate.pdf"

── Example response ──────────────────────────────────────────────────────────

{
  "timestamp": "2025-07-04T10:30:00.000Z",
  "finalScore": 72,
  "verdict": { "label": "LIKELY FAKE", "risk": "high" },
  "grokVerdict": "FAKE",
  "grokConfidence": 88,
  "grokReasoning": "The document contains a future issue date (2027), inconsistent date formats, and high passive voice density consistent with AI generation...",
  "redFlags": [
    "Future dates detected: 2027",
    "Inconsistent date formats: DD/MM/YYYY, Mon DD, YYYY",
    "Low lexical diversity (TTR: 0.38)"
  ],
  "recommendations": [
    "Request original issuing authority to verify via official portal",
    "Cross-check bank account number with IFSC registry"
  ],
  "breakdown": {
    "nerConsistency": { "score": 65, "entities": { "dates": ["15/03/2027"], "people": ["John Doe"], "orgs": [], "places": [] } },
    "aiGenerated":    { "score": 80, "ttr": "0.38" },
    "anomaly":        { "score": 45 },
    "plagiarism":     { "score": 10, "similarities": [] }
  }
}

─────────────────────────────────────────────────────────────────────────────*/