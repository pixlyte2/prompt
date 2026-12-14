const express = require("express");
const {
  getEntries,
  createEntry,
  updateEntry,
  reorderEntries,
  deleteEntry,
} = require("../controllers/mediaEntryController");
const { protect } = require("../middleware/authMiddleware");
const allowRoles  = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/",              protect,                       getEntries);
router.post("/",             protect, allowRoles("admin", "content_manager", "publisher"),  createEntry);
router.put("/reorder",       protect, allowRoles("admin", "content_manager", "publisher"),  reorderEntries);
router.put("/:id",           protect, allowRoles("admin", "content_manager", "publisher"),  updateEntry);
router.delete("/:id",        protect, allowRoles("admin", "content_manager", "publisher"),  deleteEntry);

module.exports = router;
