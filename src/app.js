const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const selfDestructRoutes = require("./routes/selfDestructRoutes");

const app = express();

const proofRoutes = require("./routes/proofVerifyRoute");
app.use("/api", proofRoutes);


app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));
app.use("/api/auth", authRoutes);
app.use("/api/selfdestruct", selfDestructRoutes);

module.exports = app;