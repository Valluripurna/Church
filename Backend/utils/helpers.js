const UAParser = require("ua-parser-js");

function parseUserAgent(userAgent) {
  const parser = new UAParser(userAgent || "");
  const browser = parser.getBrowser();
  const os = parser.getOS();
  return {
    browser: [browser.name, browser.version].filter(Boolean).join(" ") || "Unknown",
    os: [os.name, os.version].filter(Boolean).join(" ") || "Unknown",
  };
}

function getClientIp(req) {
  return (
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    "unknown"
  );
}

function sanitizeAdmin(admin) {
  if (!admin) return null;
  const { password, inviteToken, resetToken, ...safe } = admin;
  return {
    ...safe,
    _id: admin._id?.toString?.() || admin._id,
    createdBy: admin.createdBy?.toString?.() || admin.createdBy,
  };
}

module.exports = { parseUserAgent, getClientIp, sanitizeAdmin };
