const mongoose = require("mongoose");

const channelCommentSchema = new mongoose.Schema(
  {
    channelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Channel",
      required: true
    },
    text: {
      type: String,
      required: true,
      trim: true
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

channelCommentSchema.index({ companyId: 1, channelId: 1, createdAt: -1 });

module.exports =
  mongoose.models.ChannelComment ||
  mongoose.model("ChannelComment", channelCommentSchema);
