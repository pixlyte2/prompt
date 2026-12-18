const mongoose = require("mongoose");

const channelTaggedProductSchema = new mongoose.Schema(
  {
    channelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Channel",
      required: true
    },
    productId: {
      type: String,
      required: true,
      trim: true
    },
    productLink: {
      type: String,
      required: true,
      trim: true
    },
    comments: {
      type: String,
      default: "",
      trim: true
    },
    /** Normalized tag strings (from comma-separated input). */
    tags: {
      type: [String],
      default: []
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

channelTaggedProductSchema.index({ companyId: 1, channelId: 1, createdAt: -1 });

module.exports =
  mongoose.models.ChannelTaggedProduct ||
  mongoose.model("ChannelTaggedProduct", channelTaggedProductSchema);
