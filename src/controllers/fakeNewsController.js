const cloudinary = require("cloudinary").v2;
const streamifier = require("streamifier");
const extractTextFromBuffer = require("../utils/extractText");
const { analyzeFakeNewsAI } = require("../services/aiService");
const { validateSources } = require("../services/sourceValidator");
const { combineResults } = require("../services/decisionEngine");
const FakeNews = require("../models/file");

// ✅ Upload buffer to Cloudinary manually
const uploadToCloudinary = (buffer) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: "vshare_files", resource_type: "auto" },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    streamifier.createReadStream(buffer).pipe(uploadStream);
  });
};

exports.uploadFakeNews = async (req, res) => {
  try {
    console.log("✅ Controller reached");
    const { title, description, sources, trustedDomains } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: "File required" });
    }

    const fileBuffer = req.file.buffer;
    const fileName = req.file.originalname;
    const fileSize = req.file.size;

    // 🔹 Parse sources
    let parsedSources = [];
    try {
      parsedSources = sources ? JSON.parse(sources) : [];
    } catch {
      parsedSources = [];
    }

    // 🔹 Parse trusted domains
    let parsedDomains = [];
    if (trustedDomains) {
      parsedDomains = trustedDomains.split(",").map((d) => d.trim());
    }

    // 🔹 Extract text directly from buffer
    const text = await extractTextFromBuffer(fileBuffer, fileName);

    // 🔹 AI Analysis
    const aiResult = await analyzeFakeNewsAI({
      title,
      description,
      content: text.substring(0, 3000),
    });

    // 🔹 Source Validation
    const sourceResult = validateSources(parsedSources, parsedDomains);

    // 🔹 Final Decision
    const finalResult = combineResults(aiResult, sourceResult);

    // 🔹 Upload to Cloudinary after extraction
    const cloudinaryResult = await uploadToCloudinary(fileBuffer);

    // 🔹 Save to DB with all required fields
    const saved = await FakeNews.create({
      filename: fileName,
      url: cloudinaryResult.secure_url,
      public_id: cloudinaryResult.public_id,
      size: fileSize,
      expiryTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      maxViews: 100,
      uploadedBy: req.user.id, // ✅ fixed: was req.user._id
      aiResult,
      finalResult,
    });

    res.status(201).json({
      success: true,
      finalResult,
      aiResult,
      sourceResult,
      data: saved,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error processing file" });
  }
};