const mongoose = require("mongoose");
const ChannelTaggedProduct = require("../models/ChannelTaggedProduct");
const Channel = require("../models/channel");

async function assertChannelInCompany(channelId, companyId) {
  if (!mongoose.Types.ObjectId.isValid(channelId)) return null;
  return Channel.findOne({ _id: channelId, companyId }).select("_id name");
}

/** Parse tags from array or comma-separated string; trim, drop empties, dedupe. */
function normalizeTags(raw) {
  let parts = [];
  if (Array.isArray(raw)) {
    parts = raw.flatMap((t) => String(t || "").split(","));
  } else if (raw != null && raw !== "") {
    parts = String(raw).split(",");
  }
  const seen = new Set();
  const out = [];
  for (const p of parts) {
    const tag = String(p || "").trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

const createProduct = async (req, res) => {
  try {
    const productId = String(req.body.productId || "").trim();
    const productLink = String(req.body.productLink || "").trim();
    const comments = String(req.body.comments || "").trim();
    const tags = normalizeTags(req.body.tags);

    if (!productId) return res.status(400).json({ message: "Product ID required" });
    if (!productLink) return res.status(400).json({ message: "Product link required" });

    const channel = await assertChannelInCompany(req.body.channelId, req.user.companyId);
    if (!channel) {
      return res.status(400).json({ message: "Channel not found" });
    }

    const doc = await ChannelTaggedProduct.create({
      channelId: channel._id,
      productId,
      productLink,
      comments,
      tags,
      companyId: req.user.companyId,
      createdBy: req.user.id
    });

    const populated = await ChannelTaggedProduct.findById(doc._id).populate(
      "channelId",
      "name"
    );
    res.json(populated);
  } catch (error) {
    console.error("Create tagged product error:", error);
    res.status(500).json({ message: "Failed to create tagged product" });
  }
};

const getProducts = async (req, res) => {
  try {
    const filter = { companyId: req.user.companyId };
    if (req.query.channelId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.channelId)) {
        return res.status(400).json({ message: "Invalid channel" });
      }
      filter.channelId = req.query.channelId;
    }

    const products = await ChannelTaggedProduct.find(filter)
      .populate("channelId", "name")
      .sort({ createdAt: -1 });

    res.json(products);
  } catch (error) {
    console.error("Get tagged products error:", error);
    res.status(500).json({ message: "Failed to load tagged products" });
  }
};

const updateProduct = async (req, res) => {
  try {
    const doc = await ChannelTaggedProduct.findOne({
      _id: req.params.id,
      companyId: req.user.companyId
    });
    if (!doc) return res.status(404).json({ message: "Tagged product not found" });

    if (req.body.channelId !== undefined) {
      const channel = await assertChannelInCompany(
        req.body.channelId,
        req.user.companyId
      );
      if (!channel) {
        return res.status(400).json({ message: "Channel not found" });
      }
      doc.channelId = channel._id;
    }

    if (req.body.productId !== undefined) {
      const productId = String(req.body.productId || "").trim();
      if (!productId) return res.status(400).json({ message: "Product ID required" });
      doc.productId = productId;
    }

    if (req.body.productLink !== undefined) {
      const productLink = String(req.body.productLink || "").trim();
      if (!productLink) return res.status(400).json({ message: "Product link required" });
      doc.productLink = productLink;
    }

    if (req.body.comments !== undefined) {
      doc.comments = String(req.body.comments || "").trim();
    }

    if (req.body.tags !== undefined) {
      doc.tags = normalizeTags(req.body.tags);
    }

    await doc.save();
    const populated = await ChannelTaggedProduct.findById(doc._id).populate(
      "channelId",
      "name"
    );
    res.json(populated);
  } catch (error) {
    console.error("Update tagged product error:", error);
    res.status(500).json({ message: "Failed to update tagged product" });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const doc = await ChannelTaggedProduct.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId
    });
    if (!doc) return res.status(404).json({ message: "Tagged product not found" });
    res.json({ message: "Tagged product deleted" });
  } catch (error) {
    console.error("Delete tagged product error:", error);
    res.status(500).json({ message: "Failed to delete tagged product" });
  }
};

module.exports = {
  createProduct,
  getProducts,
  updateProduct,
  deleteProduct
};
