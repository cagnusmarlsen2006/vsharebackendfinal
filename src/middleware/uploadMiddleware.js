const multer = require("multer");
const cloudinary = require("cloudinary").v2;
 
// ✅ Keep Cloudinary config
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});
 
console.log("UPLOAD MIDDLEWARE CLOUDINARY:", cloudinary.config());
 
// ✅ Use memory storage so req.file.buffer is available in controller
const storage = multer.memoryStorage();
const upload = multer({ storage });
 
module.exports = upload;