require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const fileUpload = require("express-fileupload");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const { connectDB } = require("./config/database");
const { COOKIE_NAME, JWT_SECRET } = require("./middleware/auth");

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const videoRoutes = require("./routes/videoRoutes");
const galleryRoutes = require("./routes/galleryRoutes");
const eventRoutes = require("./routes/eventRoutes");
const auditRoutes = require("./routes/auditRoutes");
const contactRoutes = require("./routes/contactRoutes");

const app = express();
const port = process.env.PORT || 3000;

const frontendPath = path.join(__dirname, "..", "Frontend");
const adminPath = path.join(frontendPath, "adminfrontend");

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { message: "Too many uploads from this IP, please try again later." },
});

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(
  fileUpload({
    limits: { fileSize: 8 * 1024 * 1024 },
    abortOnLimit: true,
    useTempFiles: true,
    tempFileDir: path.join(__dirname, "tmp"),
  })
);

// IMPORTANT: only rate-limit the endpoints that actually upload/delete
// content, not the public GET endpoints. Applying this to every request
// (including GET) caused normal visitors browsing the site to hit
// "429 Too Many Requests" within a minute, making gallery photos and the
// event popup appear to randomly vanish.
function limitWriteMethods(req, res, next) {
  if (req.method === "GET") return next();
  return uploadLimiter(req, res, next);
}
app.use("/api/gallery", limitWriteMethods);
app.use("/api/events", limitWriteMethods);

// Public static site
app.use(express.static(frontendPath));

// Admin panel at /adminpage — never cache these pages, so logging out (or
// simply not being logged in) can't result in a stale dashboard being shown
// from the browser's cache or back/forward history.
app.use("/adminpage", (req, res, next) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  next();
});
// Server-side session guard for the dashboard: verifies the admin_token
// cookie BEFORE the HTML/JS bundle is ever sent. Without this, the
// dashboard file could be fetched directly (by filename or by the
// /adminpage/dashboard route) and only client-side JS would decide
// whether to redirect — meaning the page always "opened" first. Real
// permission checks still happen per-request against the DB via the
// `authenticate` middleware on every /api/* call; this is just the
// front door.
function requireAdminSession(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.redirect("/adminpage/login");
  }
  try {
    jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.redirect("/adminpage/login");
  }
}

// Block direct static access to the dashboard file by its literal name
// (e.g. /adminpage/admin_Dashboard.html) so the only way in is through
// the guarded /adminpage/dashboard route below.
app.get("/adminpage/admin_Dashboard.html", requireAdminSession, (req, res) => {
  res.sendFile(path.join(adminPath, "admin_Dashboard.html"));
});

app.use("/adminpage", express.static(adminPath));

// Admin page routes (SPA-style HTML pages)
app.get("/adminpage", (req, res) => {
  res.sendFile(path.join(adminPath, "login.html"));
});
app.get("/adminpage/login", (req, res) => {
  res.sendFile(path.join(adminPath, "login.html"));
});
app.get("/adminpage/dashboard", requireAdminSession, (req, res) => {
  res.sendFile(path.join(adminPath, "admin_Dashboard.html"));
});
app.get("/adminpage/activate", (req, res) => {
  res.sendFile(path.join(adminPath, "activate.html"));
});
app.get("/adminpage/forgot-password", (req, res) => {
  res.sendFile(path.join(adminPath, "forgot-password.html"));
});
app.get("/adminpage/reset-password", (req, res) => {
  res.sendFile(path.join(adminPath, "reset-password.html"));
});

// API routes — public content routes first
app.use("/api", videoRoutes);
app.use("/api", galleryRoutes);
app.use("/api", eventRoutes);
app.use("/api", contactRoutes);
app.use("/api", authRoutes);
app.use("/api", adminRoutes);
app.use("/api", auditRoutes);

// Legacy redirects
app.get("/login.html", (req, res) => res.redirect("/adminpage"));
app.get("/admin_Dashboard.html", (req, res) => res.redirect("/adminpage/dashboard"));

async function start() {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}`);
      console.log(`Admin panel: http://localhost:${port}/adminpage`);
      console.log(`Public site: http://localhost:${port}/`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

start();
