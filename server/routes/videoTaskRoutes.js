const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const ctrl = require("../controllers/videoTaskController");
const voiceOverUpload = require("../middleware/voiceOverUpload");

const VOICE_OVER_MAX_BYTES = 4 * 1024 * 1024;

function handleVoiceOverUpload(req, res, next) {
  voiceOverUpload.single("file")(req, res, (err) => {
    if (err) {
      const code = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      const msg =
        err.code === "LIMIT_FILE_SIZE"
          ? `File is too large. Maximum upload size is ${Math.round(VOICE_OVER_MAX_BYTES / (1024 * 1024))} MB. Use MP3 or M4A instead of WAV.`
          : err.message || "Upload failed";
      return res.status(code).json({ message: msg });
    }
    next();
  });
}

const adminOrContent = allowRoles("admin", "content_manager", "publisher");
const adminOrVoiceOver = allowRoles(
  "admin",
  "content_manager",
  "publisher",
  "voice_over",
  "voice_over_training"
);

router.get("/stats", protect, adminOrContent, ctrl.getTaskStats);
router.get("/", protect, adminOrVoiceOver, ctrl.getTasks);
router.post("/", protect, adminOrContent, ctrl.createTask);
router.delete("/bulk", protect, adminOrContent, ctrl.deleteManyTasks);
router.post("/cron/purge-voice-overs", ctrl.purgeExpiredVoiceOversCron);
router.get("/:id/voice-over", protect, adminOrVoiceOver, ctrl.downloadVoiceOver);
router.post("/:id/voice-over", protect, adminOrVoiceOver, handleVoiceOverUpload, ctrl.uploadVoiceOver);
router.delete("/:id/voice-over", protect, adminOrVoiceOver, ctrl.deleteVoiceOver);
router.put("/:id", protect, adminOrVoiceOver, ctrl.updateTask);
router.delete("/:id", protect, adminOrContent, ctrl.deleteTask);

module.exports = router;
