const StudyMaterial = require("../models/StudyMaterial");
const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");

// ─── Helper: upload buffer to Cloudinary ─────────────────
const uploadToCloudinary = (buffer, originalName) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "study_materials",
        resource_type: "auto",
        use_filename: true,
        unique_filename: true,
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    streamifier.createReadStream(buffer).pipe(uploadStream);
  });
};

// ─── POST /api/study/distribute ──────────────────────────
// Faculty uploads study material for a dept + year
exports.distribute = async (req, res) => {
  try {
    const { department, year, subject, materialType } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }
    if (!department || !year || !subject) {
      return res.status(400).json({ message: "Department, year and subject are required" });
    }

    // Upload to Cloudinary
    const result = await uploadToCloudinary(req.file.buffer, req.file.originalname);

    // Save to DB
    const material = await StudyMaterial.create({
      subject,
      department,
      year,
      materialType: materialType || "Notes",
      filename: req.file.originalname,
      url: result.secure_url,
      public_id: result.public_id,
      size: req.file.size,
      uploadedBy: req.user?.id || null,
    });

    console.log(`✅ Study material distributed: ${subject} → ${department} Year ${year}`);

    res.status(201).json({
      message: "Study material distributed successfully",
      fileId: material._id,
      subject: material.subject,
      department: material.department,
      year: material.year,
    });

  } catch (err) {
    console.error("🔥 distribute error:", err);
    res.status(500).json({ message: "Distribution failed", error: err.message });
  }
};

// ─── GET /api/study/materials?department=CSE&year=2 ───────
// Students fetch materials for their dept + year
exports.getMaterials = async (req, res) => {
  try {
    const { department, year } = req.query;

    if (!department || !year) {
      return res.status(400).json({ message: "Department and year are required" });
    }

    const materials = await StudyMaterial.find({ department, year })
      .sort({ createdAt: -1 })
      .select("subject materialType filename url size createdAt");

    res.status(200).json({ materials });

  } catch (err) {
    console.error("getMaterials error:", err);
    res.status(500).json({ message: "Failed to fetch materials" });
  }
};

// ─── DELETE /api/study/materials/:id ─────────────────────
// Faculty deletes a material
exports.deleteMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ message: "Material not found" });

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(material.public_id, {
  resource_type: "raw"
});

    await StudyMaterial.findByIdAndDelete(req.params.id);

    res.status(200).json({ message: "Material deleted successfully" });

  } catch (err) {
    console.error("deleteMaterial error:", err);
    res.status(500).json({ message: "Delete failed" });
  }
};