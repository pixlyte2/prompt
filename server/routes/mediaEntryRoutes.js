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
router.post("/",             protect, allowRoles("admin", "content_manager"),  createEntry);
router.put("/reorder",       protect, allowRoles("admin", "content_manager"),  reorderEntries);
router.put("/:id",           protect, allowRoles("admin", "content_manager"),  updateEntry);
router.delete("/:id",        protect, allowRoles("admin", "content_manager"),  deleteEntry);

module.exports = router;
