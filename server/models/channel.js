const mongoose = require("mongoose");

const channelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    /** Single channel language — Tamil or Hindi only. Optional on legacy docs. */
    language: {
      type: String,
      enum: ["Tamil", "Hindi"]
    },
    /** When true, channel is flagged for publish workflows. Default false — no impact on existing flows. */
    publish: {
      type: Boolean,
      default: false
    },
    /**
     * Dedicated publish channel ID. Generated once the first time publish is enabled
     * on create/update; never regenerated if already set.
     * Format: {ChannelNameNoSpaces}-{seq} e.g. TechDaily-1001
     */
    publishChannelId: {
      type: String,
      default: null,
      trim: true
    },
    /**
     * Optional default prompt for this channel (must belong to the same channel).
     * Saved from Prompts → Channels; consumers not wired yet.
     */
    defaultPromptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prompt",
      default: null
    }
  },
  { timestamps: true }
);

channelSchema.index(
  { companyId: 1, publishChannelId: 1 },
  { unique: true, sparse: true }
);

module.exports = mongoose.models.Channel || mongoose.model("Channel", channelSchema);
