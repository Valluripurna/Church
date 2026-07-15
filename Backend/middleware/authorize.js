const { ROLES } = require("../config/roles");

function isSuperAdmin(admin) {
  return admin?.role === ROLES.SUPER_ADMIN;
}

function hasPermission(admin, module, action = "view") {
  if (isSuperAdmin(admin)) return true;
  const perms = admin.permissions?.[module];
  if (!perms) return false;
  return perms[action] === true;
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    if (isSuperAdmin(req.admin)) return next();
    if (allowedRoles.length && !allowedRoles.includes(req.admin.role)) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }
    next();
  };
}

function requireSuperAdmin(req, res, next) {
  if (!isSuperAdmin(req.admin)) {
    return res.status(403).json({ success: false, message: "Super Admin access required." });
  }
  next();
}

function requirePermission(module, action = "view") {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    if (!hasPermission(req.admin, module, action)) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }
    next();
  };
}

function canManageAdmins(req, res, next) {
  if (!isSuperAdmin(req.admin)) {
    return res.status(403).json({ success: false, message: "Only Super Admin can manage admins." });
  }
  next();
}

module.exports = {
  isSuperAdmin,
  hasPermission,
  authorize,
  requireSuperAdmin,
  requirePermission,
  canManageAdmins,
};
