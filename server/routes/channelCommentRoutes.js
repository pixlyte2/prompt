const express = require("express");
const {
  createComment,
  getComments,
  updateComment,
  deleteComment
} = require("../controllers/channelCommentController");
const { protect } = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", protect, getComments);
router.post("/", protect, allowRoles("admin"), createComment);
router.put("/:id", protect, allowRoles("admin"), updateComment);
router.delete("/:id", protect, allowRoles("admin"), deleteComment);

module.exports = router;
