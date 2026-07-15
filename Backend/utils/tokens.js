const crypto = require("crypto");

function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

function getInviteExpiry() {
  return new Date(Date.now() + 24 * 60 * 60 * 1000);
}

function getResetExpiry() {
  return new Date(Date.now() + 60 * 60 * 1000);
}

function isTokenExpired(expiry) {
  if (!expiry) return true;
  return new Date(expiry) < new Date();
}

module.exports = { generateToken, getInviteExpiry, getResetExpiry, isTokenExpired };
