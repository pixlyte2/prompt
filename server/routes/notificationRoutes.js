const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/notificationController");

router.get("/", protect, ctrl.getMyNotifications);
router.put("/read-all", protect, ctrl.markAllRead);
router.put("/:id/read", protect, ctrl.markRead);

module.exports = router;
