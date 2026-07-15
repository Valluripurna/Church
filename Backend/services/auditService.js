const { getDB } = require("../config/database");
const { getClientIp, parseUserAgent } = require("../utils/helpers");

async function createAuditLog(req, { action, targetUser = null, details = null }) {
  try {
    const db = getDB();
    const ua = parseUserAgent(req.headers["user-agent"]);
    const performer = req.admin
      ? {
          id: req.admin._id.toString(),
          email: req.admin.email,
          fullName: req.admin.fullName,
          role: req.admin.role,
        }
      : null;

    await db.collection("audit_logs").insertOne({
      performer,
      action,
      targetUser,
      details,
      ipAddress: getClientIp(req),
      browser: ua.browser,
      os: ua.os,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error("Audit log error:", err.message);
  }
}

async function createLoginHistory(req, adminId, type = "login") {
  try {
    const db = getDB();
    const ua = parseUserAgent(req.headers["user-agent"]);

    if (type === "login") {
      await db.collection("login_history").insertOne({
        adminId: adminId.toString(),
        loginTime: new Date(),
        logoutTime: null,
        ipAddress: getClientIp(req),
        browser: ua.browser,
        os: ua.os,
      });
    } else if (type === "logout") {
      const lastSession = await db.collection("login_history").findOne(
        { adminId: adminId.toString(), logoutTime: null },
        { sort: { loginTime: -1 } }
      );
      if (lastSession) {
        await db.collection("login_history").updateOne(
          { _id: lastSession._id },
          { $set: { logoutTime: new Date() } }
        );
      }
    }
  } catch (err) {
    console.error("Login history error:", err.message);
  }
}

module.exports = { createAuditLog, createLoginHistory };
