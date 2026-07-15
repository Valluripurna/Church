const express = require("express");
const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/login", authController.login);
router.post("/logout", authenticate, authController.logout);
router.get("/me", authenticate, authController.me);
router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);
router.post("/activate-account", authController.activateAccount);
router.get("/verify-invite", authController.verifyInviteToken);
router.get("/verify-reset", authController.verifyResetToken);

module.exports = router;
