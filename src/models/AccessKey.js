const mongoose = require("mongoose");

const accessKeySchema = new mongoose.Schema({
  key: String,
  campus: String,
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("AccessKey", accessKeySchema);