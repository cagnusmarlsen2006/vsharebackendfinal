const File = require("../models/file");
const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");
const { validateContext } = require("../services/contextValidator");

// ─── Upload buffer to Cloudinary ─────────────────────────────────────────────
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

// ─── POST /api/upload ─────────────────────────────────────────────────────────
exports.uploadFile = async (req, res) => {
  try {
    console.log("✅ Upload controller reached");
    console.log("REQ BODY:", req.body);

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const { role, campus, accessKey } = req.body;

    // ── Self-destruct upload (no role/campus/accessKey needed) ──
    // Uses its own expireMinutes + maxViews sent from frontend
    let expireMinutes, maxViews;

    if (!role && !accessKey) {
      // Self-destruct path — use values from frontend directly
      expireMinutes = parseInt(req.body.expireMinutes) || 60;
      maxViews      = parseInt(req.body.maxViews)      || 1;
    } else {
      // Context-based path — validate context
      const contextResult = validateContext({ role, campus, accessKey });
      if (!contextResult.isAllowed) {
        return res.status(403).json({ message: contextResult.reason });
      }
      expireMinutes = contextResult.restrictions?.expiryMinutes || 180;
      maxViews      = contextResult.restrictions?.maxViews      || 20;
    }

    const expiryTime = new Date(Date.now() + expireMinutes * 60 * 1000);

    // Upload to Cloudinary
    const cloudinaryResult = await uploadToCloudinary(req.file.buffer);

    // Save file to DB
    const newFile = new File({
      filename: req.file.originalname,
      url: cloudinaryResult.secure_url,
      public_id: cloudinaryResult.public_id,
      size: req.file.size,
      expiryTime,
      maxViews,
      currentViews: 0,
      uploadedBy: req.user?.id || null,
      accessKey: accessKey || null,
      context: role ? { role, campus } : undefined,
    });

    await newFile.save();
    console.log("✅ File saved to DB:", newFile._id);

    res.status(200).json({
      message: "File uploaded successfully",
      file: newFile,
    });

  } catch (error) {
    console.error("🔥 UPLOAD ERROR:", error);
    res.status(500).json({ message: "Upload failed", error: error.message });
  }
};

// ─── GET /api/access/:id — stream file to browser ────────────────────────────
exports.accessFile = async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) return res.status(404).json({ message: "File not found" });

    // Expiry check
    if (file.expiryTime && new Date() > file.expiryTime) {
      await cloudinary.uploader.destroy(file.public_id);
      await File.findByIdAndDelete(file._id);
      return res.status(410).json({ message: "File expired and deleted" });
    }

    if (typeof file.currentViews !== "number") file.currentViews = 0;

    // View limit check
    if (file.currentViews >= file.maxViews) {
      await cloudinary.uploader.destroy(file.public_id);
      await File.findByIdAndDelete(file._id);
      return res.status(410).json({ message: "View limit exceeded. File deleted." });
    }

    file.currentViews += 1;
    await file.save();

    // Build correct Cloudinary download URL
    let downloadUrl = file.url;
    if (file.url.includes("/image/upload/") && file.filename.toLowerCase().endsWith(".pdf")) {
      downloadUrl = file.url.replace("/image/upload/", "/raw/upload/");
    } else if (file.url.includes("/image/upload/")) {
      downloadUrl = file.url.replace("/image/upload/", "/image/upload/fl_attachment/");
    }

    res.redirect(downloadUrl);

  } catch (error) {
    console.error("ACCESS ERROR:", error);
    res.status(500).json({ message: "Error accessing file" });
  }
};

// ─── POST /api/access-key — Faculty generates a key ──────────────────────────
const AccessKey = require("../models/AccessKey");

exports.generateAccessKey = async (req, res) => {
  try {
    const { campus } = req.body;
    const key = "KEY-" + Math.random().toString(36).substring(2, 8).toUpperCase();

    await new AccessKey({ key, campus }).save();

    console.log("✅ Key generated:", key);
    res.status(200).json({ key });

  } catch (err) {
    console.error("KEY GEN ERROR:", err);
    res.status(500).json({ message: "Key generation failed" });
  }
};

// ─── POST /api/get-file — legacy endpoint (kept for compatibility) ─────────────
exports.getFileByKey = async (req, res) => {
  try {
    const { accessKey } = req.body;
    const file = await File.findOne({ accessKey });
    if (!file) return res.status(404).json({ message: "Invalid key" });

    res.status(200).json({ filename: file.filename, url: file.url, id: file._id });
  } catch (err) {
    res.status(500).json({ message: "Error fetching file" });
  }
};

// ─── POST /api/verify-key — what the NEW frontend calls ──────────────────────
exports.verifyKey = async (req, res) => {
  try {
    const { accessKey, campus } = req.body;

    if (!accessKey) {
      return res.status(400).json({ message: "Access key is required" });
    }

    const file = await File.findOne({ accessKey });

    if (!file) {
      return res.status(404).json({ message: "Invalid key or no file found for this key" });
    }

    // Expiry check
    if (file.expiryTime && new Date() > file.expiryTime) {
      return res.status(403).json({ message: "This key has expired" });
    }

    // View limit check
    if (file.currentViews >= file.maxViews) {
      return res.status(403).json({ message: "Download limit reached for this key" });
    }

    // Campus check
    if (campus && file.context?.campus && file.context.campus !== campus) {
      return res.status(403).json({ message: "Access denied for this campus context" });
    }

    res.status(200).json({
      downloadUrl: `/api/access/${file._id}`,
      fileName: file.filename,
    });

  } catch (err) {
    console.error("VERIFY KEY ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
};