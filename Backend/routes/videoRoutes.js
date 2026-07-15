const express = require("express");
const videoController = require("../controllers/videoController");
const { authenticate } = require("../middleware/auth");
const { requirePermission } = require("../middleware/authorize");

const router = express.Router();

router.get("/videos", videoController.listVideos);

router.post("/videos", authenticate, requirePermission("sermons", "create"), videoController.createVideo);
router.put("/videos/:id", authenticate, requirePermission("sermons", "edit"), videoController.updateVideo);
router.delete("/videos/:id", authenticate, requirePermission("sermons", "delete"), videoController.deleteVideo);

module.exports = router;
