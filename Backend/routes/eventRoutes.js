const express = require("express");
const eventController = require("../controllers/eventController");
const { authenticate } = require("../middleware/auth");
const { requirePermission } = require("../middleware/authorize");

const router = express.Router();

router.get("/events", eventController.getEvent);

router.post("/events", authenticate, requirePermission("events", "create"), eventController.uploadEvent);
router.delete("/events/:id", authenticate, requirePermission("events", "delete"), eventController.deleteEvent);

module.exports = router;
