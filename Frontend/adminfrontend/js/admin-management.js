let currentAdmin = null;
let adminMeta = { modules: [], roles: [], statuses: [] };
let adminList = [];
let adminPagination = { page: 1, pages: 1, total: 0 };
let adminFilters = { search: "", role: "", status: "" };

function statusBadge(status) {
  const map = {
    pending: "bg-warning text-dark",
    active: "bg-success",
    suspended: "bg-danger",
    disabled: "bg-secondary",
  };
  return `<span class="badge ${map[status] || "bg-secondary"}">${status}</span>`;
}

function roleBadge(role) {
  const labels = { super_admin: "Super Admin", editor: "Editor" };
  return `<span class="badge bg-primary">${labels[role] || role}</span>`;
}

async function loadAdminMeta() {
  try {
    const data = await AdminAPI.request("/api/admins/meta");
    adminMeta = data;
  } catch (err) {
    console.error(err);
  }
}

async function loadAdmins(page = 1) {
  const listEl = document.getElementById("adminUsersList");
  if (!listEl) return;
  listEl.innerHTML = `<div class="text-center py-4"><div class="spinner-border text-primary"></div></div>`;

  const params = new URLSearchParams({ page, limit: 10, sortBy: "createdAt", sortOrder: "desc" });
  if (adminFilters.search) params.set("search", adminFilters.search);
  if (adminFilters.role) params.set("role", adminFilters.role);
  if (adminFilters.status) params.set("status", adminFilters.status);

  try {
    const data = await AdminAPI.request(`/api/admins?${params}`);
    adminList = data.admins || [];
    adminPagination = data.pagination || {};
    renderAdminTable();
    if (document.getElementById("statAdminUsers")) {
      document.getElementById("statAdminUsers").textContent = data.pagination?.total || adminList.length;
    }
    if (document.getElementById("adminUserCountBadge")) {
      document.getElementById("adminUserCountBadge").innerHTML = `<i class="bi bi-person-check me-1"></i> ${data.pagination?.total || 0} admins`;
    }
  } catch (err) {
    listEl.innerHTML = `<div class="alert alert-danger">${AdminAPI.escapeHtml(err.message)}</div>`;
  }
}

function renderAdminTable() {
  const listEl = document.getElementById("adminUsersList");
  if (!listEl) return;

  if (!adminList.length) {
    listEl.innerHTML = `<div class="empty-state text-center py-5"><i class="bi bi-people fs-1 text-secondary"></i><h6>No admins found</h6></div>`;
    return;
  }

  listEl.innerHTML = `
    <div class="table-responsive">
      <table class="table table-hover align-middle">
        <thead><tr>
          <th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created By</th><th>Last Login</th><th>Actions</th>
        </tr></thead>
        <tbody>
          ${adminList
            .map((a) => {
              const isSA = a.role === "super_admin";
              const isSelf = currentAdmin && a._id === currentAdmin._id;
              return `<tr>
                <td><div class="fw-semibold">${AdminAPI.escapeHtml(a.fullName)}</div></td>
                <td>${AdminAPI.escapeHtml(a.email)}</td>
                <td>${roleBadge(a.role)}</td>
                <td>${statusBadge(a.status)}</td>
                <td>${AdminAPI.escapeHtml(a.createdByName || "System")}</td>
                <td><small>${a.lastLogin ? new Date(a.lastLogin).toLocaleString() : "—"}</small></td>
                <td>
                  <div class="btn-group btn-group-sm">
                    <button class="btn btn-outline-primary" onclick="viewAdmin('${a._id}')" title="View"><i class="bi bi-eye"></i></button>
                    ${!isSA ? `<button class="btn btn-outline-secondary" onclick="editAdmin('${a._id}')" title="Edit"><i class="bi bi-pencil"></i></button>` : ""}
                    ${a.status === "pending" && !isSA ? `<button class="btn btn-outline-info" onclick="resendInvite('${a._id}')" title="Resend"><i class="bi bi-envelope"></i></button>` : ""}
                    ${a.status === "active" && !isSA ? `<button class="btn btn-outline-warning" onclick="changeStatus('${a._id}','suspended')" title="Suspend"><i class="bi bi-pause"></i></button>` : ""}
                    ${a.status === "suspended" && !isSA ? `<button class="btn btn-outline-success" onclick="changeStatus('${a._id}','active')" title="Activate"><i class="bi bi-play"></i></button>` : ""}
                    ${!isSA && !isSelf ? `<button class="btn btn-outline-danger" onclick="deleteAdminUser('${a._id}')" title="Delete"><i class="bi bi-trash"></i></button>` : ""}
                  </div>
                </td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>
    ${renderPagination()}
  `;
}

function renderPagination() {
  const { page, pages, total } = adminPagination;
  if (pages <= 1) return "";
  let html = `<nav class="mt-3"><ul class="pagination pagination-sm justify-content-center">`;
  for (let i = 1; i <= pages; i++) {
    html += `<li class="page-item ${i === page ? "active" : ""}"><a class="page-link" href="#" onclick="loadAdmins(${i});return false;">${i}</a></li>`;
  }
  html += `</ul><p class="text-center text-secondary small">${total} total admins</p></nav>`;
  return html;
}

async function inviteAdmin(e) {
  e.preventDefault();
  const fullName = document.getElementById("inviteFullName").value.trim();
  const email = document.getElementById("inviteEmail").value.trim();

  try {
    const data = await AdminAPI.request("/api/invite-admin", {
      method: "POST",
      body: JSON.stringify({ fullName, email, role: "editor" }),
    });
    AdminAPI.showToast(data.message, "success");
    document.getElementById("inviteAdminForm").reset();
    bootstrap.Modal.getInstance(document.getElementById("inviteAdminModal")).hide();
    loadAdmins();
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
}

window.resendInvite = async function (id) {
  if (!confirm("Resend invitation email?")) return;
  try {
    const data = await AdminAPI.request("/api/resend-invite", { method: "POST", body: JSON.stringify({ id }) });
    AdminAPI.showToast(data.message, "success");
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
};

window.changeStatus = async function (id, status) {
  const action = status === "suspended" ? "suspend" : "activate";
  if (!confirm(`Are you sure you want to ${action} this admin?`)) return;
  try {
    await AdminAPI.request("/api/admin/status", { method: "PATCH", body: JSON.stringify({ id, status }) });
    AdminAPI.showToast(`Admin ${status}.`, "success");
    loadAdmins();
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
};

window.deleteAdminUser = async function (id) {
  if (!confirm("Delete this admin permanently?")) return;
  try {
    await AdminAPI.request(`/api/admin/${id}`, { method: "DELETE" });
    AdminAPI.showToast("Admin deleted.", "success");
    loadAdmins();
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
};

window.viewAdmin = async function (id) {
  try {
    const data = await AdminAPI.request(`/api/admin/${id}`);
    const a = data.admin;
    document.getElementById("viewAdminBody").innerHTML = `
      <p><strong>Name:</strong> ${AdminAPI.escapeHtml(a.fullName)}</p>
      <p><strong>Email:</strong> ${AdminAPI.escapeHtml(a.email)}</p>
      <p><strong>Role:</strong> ${roleBadge(a.role)}</p>
      <p><strong>Status:</strong> ${statusBadge(a.status)}</p>
      <p><strong>Created:</strong> ${new Date(a.createdAt).toLocaleString()}</p>
      <p><strong>Last Login:</strong> ${a.lastLogin ? new Date(a.lastLogin).toLocaleString() : "Never"}</p>`;
    new bootstrap.Modal(document.getElementById("viewAdminModal")).show();
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
};

window.editAdmin = async function (id) {
  try {
    const data = await AdminAPI.request(`/api/admin/${id}`);
    const a = data.admin;
    document.getElementById("editAdminId").value = a._id;
    document.getElementById("editFullName").value = a.fullName;
    document.getElementById("editStatus").value = a.status;
    new bootstrap.Modal(document.getElementById("editAdminModal")).show();
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
};

async function saveEditAdmin(e) {
  e.preventDefault();
  const id = document.getElementById("editAdminId").value;
  const body = {
    fullName: document.getElementById("editFullName").value.trim(),
    status: document.getElementById("editStatus").value,
  };
  try {
    await AdminAPI.request(`/api/admin/${id}`, { method: "PUT", body: JSON.stringify(body) });
    AdminAPI.showToast("Admin updated.", "success");
    bootstrap.Modal.getInstance(document.getElementById("editAdminModal")).hide();
    loadAdmins();
  } catch (err) {
    AdminAPI.showToast(err.message, "error");
  }
}

async function loadAuditLogs() {
  const el = document.getElementById("auditLogsList");
  if (!el) return;
  el.innerHTML = `<div class="text-center py-4"><div class="spinner-border"></div></div>`;
  try {
    const data = await AdminAPI.request("/api/audit-logs?limit=50");
    el.innerHTML = data.logs.length
      ? `<div class="table-responsive"><table class="table table-sm"><thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Target</th><th>IP</th></tr></thead><tbody>
        ${data.logs
          .map(
            (l) =>
              `<tr><td><small>${new Date(l.timestamp).toLocaleString()}</small></td>
              <td>${AdminAPI.escapeHtml(l.performer?.fullName || "—")}</td>
              <td>${AdminAPI.escapeHtml(l.action)}</td>
              <td>${AdminAPI.escapeHtml(l.targetUser || "—")}</td>
              <td><small>${AdminAPI.escapeHtml(l.ipAddress)}</small></td></tr>`
          )
          .join("")}
        </tbody></table></div>`
      : `<p class="text-secondary">No audit logs yet.</p>`;
  } catch (err) {
    el.innerHTML = `<div class="alert alert-danger">${AdminAPI.escapeHtml(err.message)}</div>`;
  }
}

function applyPermissionUI(admin) {
  const map = {
    dashboard: '[data-section="dashboard"]',
    sermons: '[data-section="videos"]',
    gallery: '[data-section="gallery"]',
    events: '[data-section="events"]',
  };
  if (admin.role === "super_admin") return;
  for (const [mod, selector] of Object.entries(map)) {
    if (!AdminAPI.hasPermission(admin, mod, "view")) {
      document.querySelectorAll(selector).forEach((el) => (el.style.display = "none"));
    }
  }
  if (admin.role !== "super_admin") {
    document.querySelectorAll('[data-section="admin-users"],[data-section="audit-logs"]').forEach((el) => (el.style.display = "none"));
  }
}

function setupContentPermissions(admin) {
  const map = [
    { id: "addVideoButton", module: "sermons", action: "create" },
    { id: "addImageButton", module: "gallery", action: "create" },
    { id: "addEventButton", module: "events", action: "create" },
    { id: "inviteAdminBtn", module: "users", action: "create" },
  ];
  for (const { id, module, action } of map) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (!AdminAPI.hasPermission(admin, module, action)) {
      el.style.display = "none";
    }
  }
}

async function initAdminManagement(admin) {
  currentAdmin = admin;
  applyPermissionUI(admin);

  const badge = document.querySelector(".admin-badge");
  if (badge) badge.innerHTML = `<i class="bi bi-person-circle me-1"></i> ${AdminAPI.escapeHtml(admin.fullName)}`;

  if (admin.role === "super_admin") {
    await loadAdminMeta();
    document.getElementById("inviteAdminBtn")?.addEventListener("click", () => {
      new bootstrap.Modal(document.getElementById("inviteAdminModal")).show();
    });
    document.getElementById("inviteAdminForm")?.addEventListener("submit", inviteAdmin);
    document.getElementById("editAdminForm")?.addEventListener("submit", saveEditAdmin);
    document.getElementById("adminSearch")?.addEventListener("input", (e) => {
      adminFilters.search = e.target.value;
      clearTimeout(window._searchTimer);
      window._searchTimer = setTimeout(() => loadAdmins(), 400);
    });
    document.getElementById("adminStatusFilter")?.addEventListener("change", (e) => {
      adminFilters.status = e.target.value;
      loadAdmins();
    });
    loadAdmins();
  }
}

window.loadAdmins = loadAdmins;
window.loadAuditLogs = loadAuditLogs;
window.initAdminManagement = initAdminManagement;
window.setupContentPermissions = setupContentPermissions;
