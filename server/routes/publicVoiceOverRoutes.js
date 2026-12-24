const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/publicVoiceOverController");
const voiceOverUpload = require("../middleware/voiceOverUpload");

const VOICE_OVER_MAX_BYTES = 4 * 1024 * 1024;

/** Prevent browsers/proxies from serving stale public Voice-over data. */
function noStoreCache(req, res, next) {
  res.set({
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
    Expires: "0",
  });
  next();
}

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

router.use(noStoreCache);

router.get("/meta", ctrl.getMeta);
router.get("/tasks", ctrl.getTasks);
router.get("/tasks/:id/voice-over", ctrl.downloadVoiceOver);
router.post("/tasks/:id/voice-over", handleVoiceOverUpload, ctrl.uploadVoiceOver);
router.delete("/tasks/:id/voice-over", ctrl.deleteVoiceOver);

module.exports = router;
