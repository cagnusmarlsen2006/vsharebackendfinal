const File = require("../models/file");
const cloudinary = require("../config/cloudinary");

const cleanupExpiredFiles = async () => {
  try {

    const now = new Date();

    const expiredFiles = await File.find({
      expiresAt: { $lt: now }
    });

    for (const file of expiredFiles) {

      await cloudinary.uploader.destroy(file.publicId);

      await File.findByIdAndDelete(file._id);

      console.log(`Deleted expired file: ${file.fileName}`);
    }

  } catch (error) {
    console.error("Cleanup error:", error);
  }
};

module.exports = cleanupExpiredFiles;