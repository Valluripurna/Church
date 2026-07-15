const express = require("express");
const galleryController = require("../controllers/galleryController");
const { authenticate } = require("../middleware/auth");
const { requirePermission } = require("../middleware/authorize");

const router = express.Router();

router.get("/gallery", galleryController.listGallery);

router.post("/gallery", authenticate, requirePermission("gallery", "create"), galleryController.uploadGallery);
router.delete("/gallery/:id", authenticate, requirePermission("gallery", "delete"), galleryController.deleteGallery);

module.exports = router;
