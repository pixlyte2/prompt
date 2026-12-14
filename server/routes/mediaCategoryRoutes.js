const express = require("express");
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/mediaCategoryController");
const { protect } = require("../middleware/authMiddleware");
const allowRoles  = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/",       protect,                       getCategories);
router.post("/",      protect, allowRoles("admin", "content_manager", "publisher"),  createCategory);
router.put("/:id",    protect, allowRoles("admin", "content_manager", "publisher"),  updateCategory);
router.delete("/:id", protect, allowRoles("admin", "content_manager", "publisher"),  deleteCategory);

module.exports = router;
