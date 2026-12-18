const express = require("express");
const {
  createProduct,
  getProducts,
  updateProduct,
  deleteProduct
} = require("../controllers/channelTaggedProductController");
const { protect } = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", protect, getProducts);
router.post("/", protect, allowRoles("admin"), createProduct);
router.put("/:id", protect, allowRoles("admin"), updateProduct);
router.delete("/:id", protect, allowRoles("admin"), deleteProduct);

module.exports = router;
