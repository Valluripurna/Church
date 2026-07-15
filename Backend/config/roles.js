const MODULES = [
  "dashboard",
  "gallery",
  "events",
  "sermons",
  "ministries",
  "users",
  "donations",
  "videos",
  "settings",
];

const ACTIONS = ["view", "create", "edit", "delete"];

const ROLES = {
  SUPER_ADMIN: "super_admin",
  EDITOR: "editor",
};

const ROLE_LABELS = {
  super_admin: "Super Admin",
  editor: "Editor",
};

function createEmptyPermissions() {
  const permissions = {};
  for (const mod of MODULES) {
    permissions[mod] = { view: false, create: false, edit: false, delete: false };
  }
  return permissions;
}

function createFullPermissions() {
  const permissions = {};
  for (const mod of MODULES) {
    permissions[mod] = { view: true, create: true, edit: true, delete: true };
  }
  return permissions;
}

const STATUS = {
  PENDING: "pending",
  ACTIVE: "active",
  SUSPENDED: "suspended",
  DISABLED: "disabled",
};

module.exports = {
  MODULES,
  ACTIONS,
  ROLES,
  ROLE_LABELS,
  STATUS,
  createEmptyPermissions,
  createFullPermissions,
};
