const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const ctrl = require("../controllers/publishTaskController");

const staff = allowRoles("admin", "content_manager", "publisher");
const managers = allowRoles("admin", "content_manager");

router.get("/stats", protect, staff, ctrl.getStats);
router.get("/publishers", protect, managers, ctrl.getPublishers);
router.get("/suggested-assignee", protect, managers, ctrl.getSuggestedAssignee);
router.get("/eligible-video-tasks", protect, managers, ctrl.getEligibleVideoTasks);
router.get("/", protect, staff, ctrl.getTasks);
router.post("/", protect, managers, ctrl.createTask);
router.delete("/bulk", protect, managers, ctrl.deleteManyTasks);
router.put("/:id", protect, staff, ctrl.updateTask);
router.delete("/:id", protect, managers, ctrl.deleteTask);

module.exports = router;
