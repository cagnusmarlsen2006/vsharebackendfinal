const express = require("express");
const router = express.Router();
console.log("AUTH ROUTES FILE LOADED");
const { register, login, googleLogin } = require("../controllers/authController");

router.post("/register", register);
router.post("/login", login);
router.post("/google", googleLogin);

router.get("/test", (req, res) => {
  res.send("Auth route working");
});

module.exports = router;