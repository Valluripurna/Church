const express = require("express");
const auditController = require("../controllers/auditController");
const { authenticate } = require("../middleware/auth");
const { requireSuperAdmin } = require("../middleware/authorize");

const router = express.Router();
const auth = [authenticate, requireSuperAdmin];

router.get("/audit-logs", ...auth, auditController.listAuditLogs);
router.get("/login-history", ...auth, auditController.listLoginHistory);

module.exports = router;
