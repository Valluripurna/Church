const { ObjectId } = require("mongodb");
const { getDB } = require("../config/database");
const { ROLES, STATUS, ROLE_LABELS, MODULES, createFullPermissions } = require("../config/roles");
const { isValidEmail } = require("../utils/validators");
const { generateToken, getInviteExpiry } = require("../utils/tokens");
const { sendInviteEmail } = require("../utils/email");
const { isSuperAdmin } = require("../middleware/authorize");
const { createAuditLog } = require("../services/auditService");
const { sanitizeAdmin } = require("../utils/helpers");

function protectSuperAdmin(target, res) {
  if (target && isSuperAdmin(target)) {
    res.status(403).json({ success: false, message: "Super Admin cannot be modified." });
    return true;
  }
  return false;
}

async function inviteAdmin(req, res) {
  try {
    const { fullName, email } = req.body;

    if (!fullName?.trim() || !email) {
      return res.status(400).json({ success: false, message: "Name and email are required." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: "Invalid email format." });
    }

    // Editor is the only invitable role — they get full access to content
    // (videos, gallery, events) automatically, same as Super Admin, but can
    // never manage other admin accounts (that's enforced separately, not via
    // this permissions object).
    const adminRole = ROLES.EDITOR;

    const db = getDB();
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await db.collection("admins").findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: "Admin already exists." });
    }

    const inviteToken = generateToken();
    const now = new Date();
    const doc = {
      fullName: fullName.trim(),
      email: normalizedEmail,
      password: null,
      role: adminRole,
      status: STATUS.PENDING,
      permissions: createFullPermissions(),
      createdBy: req.admin._id,
      inviteToken,
      inviteExpiry: getInviteExpiry(),
      resetToken: null,
      resetExpiry: null,
      profileImage: null,
      lastLogin: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection("admins").insertOne(doc);
    await sendInviteEmail(normalizedEmail, fullName.trim(), inviteToken);
    await createAuditLog(req, {
      action: "Admin invited",
      targetUser: normalizedEmail,
      details: { role: adminRole },
    });

    const created = await db.collection("admins").findOne({ _id: result.insertedId });
    return res.status(201).json({
      success: true,
      message: "Invitation sent successfully.",
      admin: sanitizeAdmin(created),
    });
  } catch (err) {
    console.error("Invite admin error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function resendInvite(req, res) {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, message: "Admin ID required." });

    const db = getDB();
    const admin = await db.collection("admins").findOne({ _id: new ObjectId(id) });
    if (!admin) return res.status(404).json({ success: false, message: "Admin not found." });
    if (protectSuperAdmin(admin, res)) return;
    if (admin.status !== STATUS.PENDING) {
      return res.status(400).json({ success: false, message: "Only pending admins can receive a new invitation." });
    }

    const inviteToken = generateToken();
    await db.collection("admins").updateOne(
      { _id: admin._id },
      { $set: { inviteToken, inviteExpiry: getInviteExpiry(), updatedAt: new Date() } }
    );

    await sendInviteEmail(admin.email, admin.fullName, inviteToken);
    await createAuditLog(req, { action: "Invitation resent", targetUser: admin.email });

    return res.json({ success: true, message: "Invitation resent successfully." });
  } catch (err) {
    console.error("Resend invite error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function listAdmins(req, res) {
  try {
    const db = getDB();
    const {
      search = "",
      role,
      status,
      page = 1,
      limit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const filter = {};
    if (search) {
      const regex = new RegExp(search, "i");
      filter.$or = [{ fullName: regex }, { email: regex }];
    }
    if (role) filter.role = role;
    if (status) filter.status = status;

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const collection = db.collection("admins");
    const [admins, total] = await Promise.all([
      collection
        .find(filter)
        .project({ password: 0, inviteToken: 0, resetToken: 0 })
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit, 10))
        .toArray(),
      collection.countDocuments(filter),
    ]);

    // Enrich with creator name
    const creatorIds = [...new Set(admins.map((a) => a.createdBy?.toString()).filter(Boolean))];
    const creators = creatorIds.length
      ? await collection
          .find({ _id: { $in: creatorIds.map((id) => new ObjectId(id)) } })
          .project({ fullName: 1 })
          .toArray()
      : [];
    const creatorMap = Object.fromEntries(creators.map((c) => [c._id.toString(), c.fullName]));

    const enriched = admins.map((a) => ({
      ...sanitizeAdmin(a),
      createdByName: a.createdBy ? creatorMap[a.createdBy.toString()] || "System" : "System",
      roleLabel: ROLE_LABELS[a.role] || a.role,
    }));

    return res.json({
      success: true,
      admins: enriched,
      pagination: {
        total,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        pages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (err) {
    console.error("List admins error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function getAdmin(req, res) {
  try {
    const db = getDB();
    const admin = await db
      .collection("admins")
      .findOne({ _id: new ObjectId(req.params.id) }, { projection: { password: 0, inviteToken: 0, resetToken: 0 } });

    if (!admin) return res.status(404).json({ success: false, message: "Admin not found." });
    return res.json({ success: true, admin: sanitizeAdmin(admin) });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function updateAdmin(req, res) {
  try {
    const db = getDB();
    const target = await db.collection("admins").findOne({ _id: new ObjectId(req.params.id) });
    if (!target) return res.status(404).json({ success: false, message: "Admin not found." });
    if (protectSuperAdmin(target, res)) return;

    const { fullName, status } = req.body;
    const updates = { updatedAt: new Date() };

    if (fullName) updates.fullName = fullName.trim();
    if (status) {
      updates.status = status;
    }

    await db.collection("admins").updateOne({ _id: target._id }, { $set: updates });
    await createAuditLog(req, { action: "Admin updated", targetUser: target.email, details: updates });

    const updated = await db.collection("admins").findOne({ _id: target._id });
    return res.json({ success: true, message: "Admin updated.", admin: sanitizeAdmin(updated) });
  } catch (err) {
    console.error("Update admin error:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function updateStatus(req, res) {
  try {
    const { id, status } = req.body;
    if (!id || !status) {
      return res.status(400).json({ success: false, message: "ID and status are required." });
    }

    const db = getDB();
    const target = await db.collection("admins").findOne({ _id: new ObjectId(id) });
    if (!target) return res.status(404).json({ success: false, message: "Admin not found." });
    if (protectSuperAdmin(target, res)) return;

    await db.collection("admins").updateOne(
      { _id: target._id },
      { $set: { status, updatedAt: new Date() } }
    );

    await createAuditLog(req, { action: `Admin status changed to ${status}`, targetUser: target.email });
    return res.json({ success: true, message: `Admin ${status}.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function deleteAdmin(req, res) {
  try {
    const db = getDB();
    const target = await db.collection("admins").findOne({ _id: new ObjectId(req.params.id) });
    if (!target) return res.status(404).json({ success: false, message: "Admin not found." });
    if (protectSuperAdmin(target, res)) return;

    if (target._id.toString() === req.admin._id.toString()) {
      return res.status(403).json({ success: false, message: "You cannot delete your own account." });
    }

    await db.collection("admins").deleteOne({ _id: target._id });
    await createAuditLog(req, { action: "Admin deleted", targetUser: target.email });
    return res.json({ success: true, message: "Admin deleted successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function getDashboardStats(req, res) {
  try {
    const db = getDB();
    const collection = db.collection("admins");

    const [total, active, pending, suspended, lastLoginAdmin, recentLogs] = await Promise.all([
      collection.countDocuments({}),
      collection.countDocuments({ status: STATUS.ACTIVE }),
      collection.countDocuments({ status: STATUS.PENDING }),
      collection.countDocuments({ status: STATUS.SUSPENDED }),
      collection.findOne({ lastLogin: { $ne: null } }, { sort: { lastLogin: -1 } }),
      db.collection("audit_logs").find({}).sort({ timestamp: -1 }).limit(10).toArray(),
    ]);

    return res.json({
      success: true,
      stats: {
        totalAdmins: total,
        activeAdmins: active,
        pendingInvitations: pending,
        suspendedAdmins: suspended,
        lastLogin: lastLoginAdmin
          ? { fullName: lastLoginAdmin.fullName, email: lastLoginAdmin.email, at: lastLoginAdmin.lastLogin }
          : null,
      },
      recentActivities: recentLogs,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error." });
  }
}

async function getRolesAndModules(req, res) {
  return res.json({
    success: true,
    roles: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
    modules: MODULES,
    actions: ["view", "create", "edit", "delete"],
    statuses: Object.values(STATUS),
  });
}

module.exports = {
  inviteAdmin,
  resendInvite,
  listAdmins,
  getAdmin,
  updateAdmin,
  updateStatus,
  deleteAdmin,
  getDashboardStats,
  getRolesAndModules,
};
