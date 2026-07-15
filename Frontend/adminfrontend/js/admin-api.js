const API_BASE = "";

const AdminAPI = {
  async request(url, options = {}) {
    const res = await fetch(`${API_BASE}${url}`, {
      credentials: "include",
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || "Request failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },

  async requestForm(url, formData, method = "POST") {
    const res = await fetch(`${API_BASE}${url}`, {
      method,
      credentials: "include",
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Request failed");
    return data;
  },

  async getMe() {
    return this.request("/api/me");
  },

  async logout() {
    return this.request("/api/logout", { method: "POST" });
  },

  hasPermission(admin, module, action = "view") {
    if (!admin) return false;
    if (admin.role === "super_admin") return true;
    return admin.permissions?.[module]?.[action] === true;
  },

  showToast(message, type = "success") {
    let container = document.getElementById("toastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "toastContainer";
      container.className = "toast-container position-fixed top-0 end-0 p-3";
      container.style.zIndex = "9999";
      document.body.appendChild(container);
    }
    const id = `toast-${Date.now()}`;
    const bg = type === "success" ? "text-bg-success" : type === "error" ? "text-bg-danger" : "text-bg-primary";
    container.insertAdjacentHTML(
      "beforeend",
      `<div id="${id}" class="toast ${bg}" role="alert"><div class="toast-body">${message}</div></div>`
    );
    const el = document.getElementById(id);
    const toast = new bootstrap.Toast(el, { delay: 3500 });
    toast.show();
    el.addEventListener("hidden.bs.toast", () => el.remove());
  },

  escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  },

  validatePassword(password) {
    const rules = [
      { test: (p) => p.length >= 8, label: "8+ characters" },
      { test: (p) => /[A-Z]/.test(p), label: "Uppercase" },
      { test: (p) => /[a-z]/.test(p), label: "Lowercase" },
      { test: (p) => /[0-9]/.test(p), label: "Number" },
      { test: (p) => /[^A-Za-z0-9]/.test(p), label: "Special char" },
    ];
    const passed = rules.filter((r) => r.test(password)).length;
    const labels = ["Weak", "Weak", "Fair", "Good", "Strong", "Strong"];
    return { score: passed, label: labels[passed] || "Weak", rules, max: 5 };
  },

  updatePasswordStrength(inputId, barId, labelId) {
    const input = document.getElementById(inputId);
    const bar = document.getElementById(barId);
    const label = document.getElementById(labelId);
    if (!input || !bar) return;
    input.addEventListener("input", () => {
      const { score, label: text, max } = AdminAPI.validatePassword(input.value);
      const pct = (score / max) * 100;
      bar.style.width = `${pct}%`;
      bar.className = `progress-bar ${score <= 2 ? "bg-danger" : score <= 3 ? "bg-warning" : "bg-success"}`;
      if (label) label.textContent = input.value ? text : "";
    });
  },
};

async function requireAuth() {
  try {
    const data = await AdminAPI.getMe();
    return data.admin;
  } catch {
    window.location.href = "/adminpage/login";
    return null;
  }
}

window.AdminAPI = AdminAPI;
window.requireAuth = requireAuth;
