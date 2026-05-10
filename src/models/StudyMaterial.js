const mongoose = require("mongoose");

const studyMaterialSchema = new mongoose.Schema({
  subject: { type: String, required: true },
  department: { type: String, required: true },
  year: { type: String, required: true },
  materialType: {
    type: String,
    enum: ["Notes", "Question Bank", "Assignment", "Syllabus", "Reference"],
    default: "Notes",
  },
  filename: { type: String, required: true },
  url: { type: String, required: true },
  public_id: { type: String, required: true },
  size: { type: Number },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("StudyMaterial", studyMaterialSchema);