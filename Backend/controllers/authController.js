const { ObjectId } = require("mongodb");
const { getDB } = require("../config/database");
const { ROLES, STATUS } = require("../config/roles");
const { comparePassword, hashPassword } = require("../utils/password");
const { isValidEmail, validatePassword } = require("../utils/validators");
const { generateToken, getInviteExpiry, getResetExpiry, isTokenExpired } = require("../utils/tokens");
const { sendInviteEmail, sendResetPasswordEmail } = require("../utils/email");
const { signToken, COOKIE_NAME, JWT_EXPIRY } = require("../middleware/auth");
const { isSuperAdmin } = require("../middleware/authorize");
const { createAuditLog, createLoginHistory } = require("../services/auditService");
const { sanitizeAdmin } = require("../utils/helpers");

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 8 * 60 * 60 * 1000,
  });
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: "Invalid email format." });
    }

    const db = getDB();
    const admin = await db.collection("admins").findOne({ email: email.toLowerCase().trim() });

    if (!admin || !admin.password) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    if (admin.status === STATUS.PENDING) {
      return res.status(403).json({ success: false, message: "Please activate your account first." });
    }
    if (admin.status === STATUS.SUSPENDED) {
      return res.status(403).json({ success: false, message: "Your account has been suspended." });
    }
    if (admin.status === STATUS.DISABLED) {
      return res.status(403).json({ success: false, message: "Your account has been disabled." });
    }

    const valid = await comparePassword(password, admin.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    await db.collection("admins").updateOne(
      { _id: admin._id },
      { $set: { lastLogin: new Date(), updatedAt: new Date() } }
    );

    const token = signToken(admin);
    setAuthCookie(res, token);
    req.admin = admin;
    await createAuditLog(req, { action: "Admin logged in" });
    await createLoginHistory(req, admin._id, "login");

    return res.json({
      success: true,
      message: "Login successful.",
      admin: sanitizeAdmin(admin),
      token,
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function logout(req, res) {
  try {
    if (req.admin) {
      await createAuditLog(req, { action: "Admin logged out" });
      await createLoginHistory(req, req.admin._id, "logout");
    }
    res.clearCookie(COOKIE_NAME);
    return res.json({ success: true, message: "Logged out successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function me(req, res) {
  return res.json({ success: true, admin: sanitizeAdmin(req.admin) });
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ success: false, message: "Valid email is required." });
    }

    const db = getDB();
    const admin = await db.collection("admins").findOne({ email: email.toLowerCase().trim() });

    // Always return success to prevent email enumeration
    if (!admin || admin.status !== STATUS.ACTIVE) {
      return res.json({ success: true, message: "If that email exists, a reset link has been sent." });
    }

    const resetToken = generateToken();
    await db.collection("admins").updateOne(
      { _id: admin._id },
      { $set: { resetToken, resetExpiry: getResetExpiry(), updatedAt: new Date() } }
    );

    await sendResetPasswordEmail(admin.email, admin.fullName, resetToken);
    await createAuditLog(req, { action: "Password reset requested", targetUser: admin.email });

    return res.json({ success: true, message: "If that email exists, a reset link has been sent." });
  } catch (err) {
    console.error("Forgot password error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function resetPassword(req, res) {
  try {
    const { token, password, confirmPassword } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, message: "Token and password are required." });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    const validation = validatePassword(password);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.errors.join(". ") });
    }

    const db = getDB();
    const admin = await db.collection("admins").findOne({ resetToken: token });
    if (!admin || isTokenExpired(admin.resetExpiry)) {
      return res.status(400).json({ success: false, message: "Invalid or expired reset link." });
    }

    const hashed = await hashPassword(password);
    await db.collection("admins").updateOne(
      { _id: admin._id },
      {
        $set: { password: hashed, updatedAt: new Date() },
        $unset: { resetToken: "", resetExpiry: "" },
      }
    );

    await createAuditLog(req, { action: "Password reset completed", targetUser: admin.email });
    return res.json({ success: true, message: "Password updated. You can now log in." });
  } catch (err) {
    console.error("Reset password error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function activateAccount(req, res) {
  try {
    const { token, password, confirmPassword } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, message: "Token and password are required." });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    const validation = validatePassword(password);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.errors.join(". ") });
    }

    const db = getDB();
    const admin = await db.collection("admins").findOne({ inviteToken: token });
    if (!admin) {
      return res.status(400).json({ success: false, message: "Invalid invitation link." });
    }
    if (isTokenExpired(admin.inviteExpiry)) {
      return res.status(400).json({ success: false, message: "Invitation expired." });
    }

    const hashed = await hashPassword(password);
    await db.collection("admins").updateOne(
      { _id: admin._id },
      {
        $set: { password: hashed, status: STATUS.ACTIVE, updatedAt: new Date() },
        $unset: { inviteToken: "", inviteExpiry: "" },
      }
    );

    await createAuditLog(req, { action: "Account activated", targetUser: admin.email });
    return res.json({ success: true, message: "Account activated. Please log in." });
  } catch (err) {
    console.error("Activate account error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function verifyInviteToken(req, res) {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ success: false, message: "Token required." });

    const db = getDB();
    const admin = await db.collection("admins").findOne({ inviteToken: token });
    if (!admin) {
      return res.status(400).json({ success: false, message: "Invalid invitation link.", expired: false });
    }
    if (isTokenExpired(admin.inviteExpiry)) {
      return res.status(400).json({ success: false, message: "Invitation expired.", expired: true });
    }

    return res.json({
      success: true,
      fullName: admin.fullName,
      email: admin.email,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function verifyResetToken(req, res) {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ success: false, message: "Token required." });

    const db = getDB();
    const admin = await db.collection("admins").findOne({ resetToken: token });
    if (!admin || isTokenExpired(admin.resetExpiry)) {
      return res.status(400).json({ success: false, message: "Invalid or expired reset link.", expired: true });
    }

    return res.json({ success: true, email: admin.email });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

module.exports = {
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
  activateAccount,
  verifyInviteToken,
  verifyResetToken,
};
