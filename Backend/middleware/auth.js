const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/database");
const { ROLES, STATUS } = require("../config/roles");
const { sanitizeAdmin } = require("../utils/helpers");

const JWT_SECRET = process.env.JWT_SECRET || "change-this-secret-in-production";
const JWT_EXPIRY = process.env.JWT_EXPIRY || "8h";
const COOKIE_NAME = "admin_token";

function signToken(admin) {
  return jwt.sign(
    { id: admin._id.toString(), email: admin.email, role: admin.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
}

function getTokenFromRequest(req) {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) return authHeader.slice(7);
  return null;
}

async function verifyToken(req, res, next) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDB();
    const admin = await db.collection("admins").findOne({ _id: new ObjectId(decoded.id) });

    if (!admin) {
      return res.status(401).json({ success: false, message: "Invalid session." });
    }

    if (admin.status !== STATUS.ACTIVE && admin.role !== ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: "Account is not active." });
    }

    req.admin = admin;
    req.adminSafe = sanitizeAdmin(admin);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid or expired token." });
  }
}

function authenticate(req, res, next) {
  return verifyToken(req, res, next);
}

function optionalAuth(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) return next();
  return verifyToken(req, res, next);
}

module.exports = {
  signToken,
  verifyToken,
  authenticate,
  optionalAuth,
  JWT_SECRET,
  COOKIE_NAME,
  JWT_EXPIRY,
};
