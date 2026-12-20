const express = require("express");

const {
    signup,
    login,
    changePassword
} = require("../controllers/auth.controller");

const verifyToken = require("../middleware/auth.middleware");
const {
    signupLimiter,
    loginLimiter,
    changePasswordLimiter
} = require("../middleware/rateLimit.middleware");

const router = express.Router();

router.post("/signup", signupLimiter, signup);
router.post("/login", loginLimiter, login);
router.put("/change-password", verifyToken, changePasswordLimiter, changePassword);

module.exports = router;