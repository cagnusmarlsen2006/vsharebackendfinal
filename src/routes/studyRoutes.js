const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");

const {
  distribute,
  getMaterials,
  deleteMaterial,
} = require("../controllers/studyController");

// 📌 Upload file
router.post("/distribute", upload.single("file"), distribute);

// 📌 Get materials
router.get("/materials", getMaterials);

// 📌 Delete file
router.delete("/materials/:id", deleteMaterial);

module.exports = router;