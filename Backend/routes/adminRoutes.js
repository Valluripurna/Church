const express = require("express");
const adminController = require("../controllers/adminController");
const { authenticate } = require("../middleware/auth");
const { canManageAdmins } = require("../middleware/authorize");

const router = express.Router();
const auth = [authenticate, canManageAdmins];

router.post("/invite-admin", ...auth, adminController.inviteAdmin);
router.post("/resend-invite", ...auth, adminController.resendInvite);
router.get("/admins", ...auth, adminController.listAdmins);
router.get("/admins/meta", ...auth, adminController.getRolesAndModules);
router.get("/admins/dashboard", ...auth, adminController.getDashboardStats);
router.get("/admin/:id", ...auth, adminController.getAdmin);
router.put("/admin/:id", ...auth, adminController.updateAdmin);
router.delete("/admin/:id", ...auth, adminController.deleteAdmin);
router.patch("/admin/status", ...auth, adminController.updateStatus);

module.exports = router;
