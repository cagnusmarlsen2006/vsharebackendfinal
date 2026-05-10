const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");
const authMiddleware = require("../middleware/authMiddleware");

const {
  uploadFile,
  accessFile,
  generateAccessKey,
  getFileByKey,
  verifyKey,          // ✅ new
} = require("../controllers/selfDestructController");

// 🔥 Upload file (Faculty)
router.post("/upload", upload.single("file"), uploadFile);

// 🔐 Generate access key (Faculty)
router.post("/access-key", generateAccessKey);

// 📂 Access/download file by ID
router.get("/access/:id", accessFile);

// 🎓 Student: verify key → get download link (matches Context.jsx)
router.post("/verify-key", verifyKey);

// Legacy endpoint (kept in case anything else uses it)
router.post("/get-file", getFileByKey);

module.exports = router;