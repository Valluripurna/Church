const { getDB } = require("../config/database");

async function listAuditLogs(req, res) {
  try {
    const db = getDB();
    const { page = 1, limit = 20, search = "" } = req.query;
    const filter = {};
    if (search) {
      const regex = new RegExp(search, "i");
      filter.$or = [{ action: regex }, { "performer.email": regex }, { targetUser: regex }];
    }

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const collection = db.collection("audit_logs");

    const [logs, total] = await Promise.all([
      collection.find(filter).sort({ timestamp: -1 }).skip(skip).limit(parseInt(limit, 10)).toArray(),
      collection.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      logs,
      pagination: {
        total,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        pages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (err) {
    console.error("Audit logs error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function listLoginHistory(req, res) {
  try {
    const db = getDB();
    const { page = 1, limit = 20 } = req.query;
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const collection = db.collection("login_history");

    const [history, total] = await Promise.all([
      collection.find({}).sort({ loginTime: -1 }).skip(skip).limit(parseInt(limit, 10)).toArray(),
      collection.countDocuments({}),
    ]);

    return res.json({
      success: true,
      history,
      pagination: { total, page: parseInt(page, 10), limit: parseInt(limit, 10) },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

module.exports = { listAuditLogs, listLoginHistory };
