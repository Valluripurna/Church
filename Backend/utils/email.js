const nodemailer = require("nodemailer");

let transporter;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    console.warn("SMTP not configured — emails will be logged to console.");
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
}

const baseUrl = () => process.env.APP_URL || "http://localhost:3000";

async function sendMail({ to, subject, html }) {
  const transport = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@church.local";

  if (!transport) {
    console.log("\n--- EMAIL (dev mode) ---");
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    console.log("--- END EMAIL ---\n");
    return { success: true, dev: true };
  }

  await transport.sendMail({ from, to, subject, html });
  return { success: true };
}

function inviteEmailHtml(fullName, token) {
  const link = `${baseUrl()}/adminpage/activate?token=${encodeURIComponent(token)}`;
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;">
      <h2 style="color:#1a73e8;">You're Invited to Become an Admin</h2>
      <p>Hello ${fullName},</p>
      <p>You have been invited as an Admin for the Church Admin Panel.</p>
      <p>Click the button below to activate your account.</p>
      <p style="text-align:center;margin:32px 0;">
        <a href="${link}" style="background:#4285f4;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">Activate Account</a>
      </p>
      <p style="color:#666;font-size:14px;">Or copy and paste this link into your browser:</p>
      <p style="word-break:break-all;font-size:13px;"><a href="${link}">${link}</a></p>
      <p style="color:#666;font-size:14px;">This invitation expires in 24 hours.</p>
      <p style="color:#666;font-size:14px;">If you were not expecting this invitation, you can safely ignore this email.</p>
    </div>`;
}

function resetPasswordEmailHtml(fullName, token) {
  const link = `${baseUrl()}/adminpage/reset-password?token=${encodeURIComponent(token)}`;
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;">
      <h2 style="color:#1a73e8;">Reset Your Password</h2>
      <p>Hello ${fullName},</p>
      <p>We received a request to reset your admin account password.</p>
      <p style="text-align:center;margin:32px 0;">
        <a href="${link}" style="background:#4285f4;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">Reset Password</a>
      </p>
      <p style="color:#666;font-size:14px;">Or copy and paste this link into your browser:</p>
      <p style="word-break:break-all;font-size:13px;"><a href="${link}">${link}</a></p>
      <p style="color:#666;font-size:14px;">This link expires in 1 hour.</p>
      <p style="color:#666;font-size:14px;">If you did not request this, you can safely ignore this email.</p>
    </div>`;
}

async function sendInviteEmail(to, fullName, token) {
  return sendMail({
    to,
    subject: "You're Invited to Become an Admin",
    html: inviteEmailHtml(fullName, token),
  });
}

async function sendResetPasswordEmail(to, fullName, token) {
  return sendMail({
    to,
    subject: "Reset Your Admin Password",
    html: resetPasswordEmailHtml(fullName, token),
  });
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function contactNotificationHtml({ name, email, phone, message, subject }) {
  const isPrayer = /prayer/i.test(subject || "");
  const title = isPrayer ? "New Prayer Request" : "New Contact Message";
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;">
      <h2 style="color:#1a73e8;margin-bottom:8px;">${title}</h2>
      <p style="color:#666;margin-top:0;">A visitor submitted the website form.</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#666;width:120px;">Subject</td><td style="padding:8px 0;font-weight:600;">${escapeHtml(subject)}</td></tr>
        <tr><td style="padding:8px 0;color:#666;">Name</td><td style="padding:8px 0;">${escapeHtml(name)}</td></tr>
        <tr><td style="padding:8px 0;color:#666;">Email</td><td style="padding:8px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
        <tr><td style="padding:8px 0;color:#666;">Phone</td><td style="padding:8px 0;">${escapeHtml(phone || "—")}</td></tr>
      </table>
      <div style="background:#f5f8ff;border-radius:12px;padding:16px;border:1px solid #e3ecff;">
        <p style="margin:0 0 8px;color:#666;font-size:13px;text-transform:uppercase;letter-spacing:0.04em;">Message</p>
        <p style="margin:0;white-space:pre-wrap;line-height:1.6;">${escapeHtml(message)}</p>
      </div>
    </div>`;
}

async function sendContactNotificationToAdmins(adminEmails, details) {
  const isPrayer = /prayer/i.test(details.subject || "");
  const subject = isPrayer
    ? `Prayer Request from ${details.name}`
    : `Contact Form: ${details.subject || "New message"}`;

  return sendMail({
    to: adminEmails,
    subject,
    html: contactNotificationHtml(details),
  });
}

module.exports = {
  sendInviteEmail,
  sendResetPasswordEmail,
  sendContactNotificationToAdmins,
  sendMail,
};
