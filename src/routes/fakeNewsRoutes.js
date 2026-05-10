const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");
const { uploadFakeNews } = require("../controllers/fakeNewsController");
const authMiddleware = require("../middleware/authMiddleware"); // ✅ added

// Upload fake news file
router.post("/upload", authMiddleware, upload.single("file"), uploadFakeNews); // ✅ added authMiddleware

module.exports = router;