const mongoose = require("mongoose");
const ChannelComment = require("../models/ChannelComment");
const Channel = require("../models/channel");

async function assertChannelInCompany(channelId, companyId) {
  if (!mongoose.Types.ObjectId.isValid(channelId)) return null;
  return Channel.findOne({ _id: channelId, companyId }).select("_id name");
}

const createComment = async (req, res) => {
  try {
    const text = String(req.body.text || "").trim();
    if (!text) return res.status(400).json({ message: "Comment text required" });

    const channelId = req.body.channelId;
    const channel = await assertChannelInCompany(channelId, req.user.companyId);
    if (!channel) {
      return res.status(400).json({ message: "Channel not found" });
    }

    const comment = await ChannelComment.create({
      channelId: channel._id,
      text,
      companyId: req.user.companyId,
      createdBy: req.user.id
    });

    const populated = await ChannelComment.findById(comment._id).populate(
      "channelId",
      "name"
    );
    res.json(populated);
  } catch (error) {
    console.error("Create channel comment error:", error);
    res.status(500).json({ message: "Failed to create comment" });
  }
};

const getComments = async (req, res) => {
  try {
    const filter = { companyId: req.user.companyId };
    if (req.query.channelId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.channelId)) {
        return res.status(400).json({ message: "Invalid channel" });
      }
      filter.channelId = req.query.channelId;
    }

    const comments = await ChannelComment.find(filter)
      .populate("channelId", "name")
      .sort({ createdAt: -1 });

    res.json(comments);
  } catch (error) {
    console.error("Get channel comments error:", error);
    res.status(500).json({ message: "Failed to load comments" });
  }
};

const updateComment = async (req, res) => {
  try {
    const comment = await ChannelComment.findOne({
      _id: req.params.id,
      companyId: req.user.companyId
    });
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (req.body.channelId !== undefined) {
      const channel = await assertChannelInCompany(
        req.body.channelId,
        req.user.companyId
      );
      if (!channel) {
        return res.status(400).json({ message: "Channel not found" });
      }
      comment.channelId = channel._id;
    }

    if (req.body.text !== undefined) {
      const text = String(req.body.text || "").trim();
      if (!text) return res.status(400).json({ message: "Comment text required" });
      comment.text = text;
    }

    await comment.save();
    const populated = await ChannelComment.findById(comment._id).populate(
      "channelId",
      "name"
    );
    res.json(populated);
  } catch (error) {
    console.error("Update channel comment error:", error);
    res.status(500).json({ message: "Failed to update comment" });
  }
};

const deleteComment = async (req, res) => {
  try {
    const comment = await ChannelComment.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId
    });
    if (!comment) return res.status(404).json({ message: "Comment not found" });
    res.json({ message: "Comment deleted" });
  } catch (error) {
    console.error("Delete channel comment error:", error);
    res.status(500).json({ message: "Failed to delete comment" });
  }
};

module.exports = {
  createComment,
  getComments,
  updateComment,
  deleteComment
};
