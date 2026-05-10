const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  url: { type: String, required: true },
  public_id: { type: String, required: true },
  size: { type: Number, required: true },
  expiryTime: { type: Date, required: true },
  maxViews: { type: Number, required: true },
  currentViews: { type: Number, default: 0 },

  // ✅ NOT required — faculty may not be logged in
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: false,
    default: null,
  },

  accessKey: { type: String, required: false,},

  context: {
    role: { type: String },
    campus: { type: String },
  },

  aiResult: {
    verdict: String,
    confidence: Number,
    reason: String,
  },

  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("File", fileSchema);