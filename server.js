require("dotenv").config();
console.log("CLOUD CONFIG:", {
  name: process.env.CLOUD_NAME,
  key: process.env.CLOUD_API_KEY,
  secret: process.env.CLOUD_API_SECRET ? "✅ loaded" : "❌ MISSING"
});
const express = require("express");
const studyRoutes = require("./src/routes/studyRoutes");
const cors = require("cors");
const fakeNewsRoutes = require("./src/routes/fakeNewsRoutes");
const connectDB = require("./src/config/db");
const authRoutes = require("./src/routes/authRoutes");
const selfDestructRoutes = require("./src/routes/selfDestructRoutes");

const cron = require("node-cron");
const cleanupExpiredFiles = require("./src/utils/cleanupExpiredFiles");

const app = express();
const botRoutes = require("./src/routes/botRoutes");
console.log("THIS IS THE CORRECT SERVER RUNNING");
  
connectDB();

app.use(cors());
app.use(express.json());
app.use("/api/study", studyRoutes);
// ROUTES
app.use("/api", require("./src/routes/selfDestructRoutes"));
app.use("/api/auth", authRoutes);
app.use("/api/selfdestruct", selfDestructRoutes);
app.use("/api/fakenews", fakeNewsRoutes);
app.use("/api/bot", botRoutes);
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});


// CRON JOB FOR CLEANING EXPIRED FILES
cron.schedule("*/10 * * * *", async () => {
  console.log("Running expired file cleanup...");
  await cleanupExpiredFiles();
});