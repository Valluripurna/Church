const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function isValidEmail(email) {
  if (!email || typeof email !== "string") return false;
  return EMAIL_REGEX.test(email.trim());
}

const PASSWORD_RULES = [
  { test: (p) => p.length >= 8, message: "At least 8 characters" },
  { test: (p) => /[A-Z]/.test(p), message: "One uppercase letter" },
  { test: (p) => /[a-z]/.test(p), message: "One lowercase letter" },
  { test: (p) => /[0-9]/.test(p), message: "One number" },
  { test: (p) => /[^A-Za-z0-9]/.test(p), message: "One special character" },
];

function validatePassword(password) {
  const errors = [];
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(password)) errors.push(rule.message);
  }
  return { valid: errors.length === 0, errors };
}

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: "Weak" };
  let score = 0;
  for (const rule of PASSWORD_RULES) {
    if (rule.test(password)) score++;
  }
  const labels = ["Weak", "Weak", "Fair", "Good", "Strong", "Strong"];
  return { score, label: labels[score] || "Weak", max: 5 };
}

module.exports = { isValidEmail, validatePassword, getPasswordStrength, PASSWORD_RULES };
