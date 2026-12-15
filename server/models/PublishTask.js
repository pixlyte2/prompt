const mongoose = require("mongoose");

const publishTaskSchema = new mongoose.Schema(
  {
    taskType: {
      type: String,
      enum: ["production_hub", "poster"],
      required: true,
    },
    /**
     * Soft link to Production Hub (VideoTask) when taskType === production_hub.
     * Deleting a PublishTask must never cascade to VideoTask (no delete/status/field clears).
     */
    videoTaskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VideoTask",
      default: null,
    },
    /** Auto-incremented display id for poster tasks */
    posterId: { type: Number, default: null },
    /** Dedicated YouTube publish metadata (not Production Hub VideoTask.title/script) */
    youtubeTitle: {
      type: String,
      trim: true,
      // Allow legacy docs that only have `title` until pre-validate migrates them
      required: function requiresYoutubeTitle() {
        return !String(this.title || "").trim();
      },
    },
    youtubeDescription: { type: String, default: "" },
    youtubeTags: { type: String, default: "" },
    /**
     * Legacy aliases — older docs may have stored YouTube metadata as title/description/tags.
     * Kept so Mongoose can load them; API responses map these into youtube* and omit these keys.
     */
    title: { type: String, trim: true },
    description: { type: String },
    tags: { type: String },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    /** Denormalized for list UIs */
    assignedToName: { type: String, default: "" },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      default: "in_progress",
    },
    completedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
  },
  { timestamps: true }
);

publishTaskSchema.index({ status: 1, createdAt: -1 });
publishTaskSchema.index({ status: 1, completedAt: -1 });
publishTaskSchema.index({ assignedTo: 1, status: 1 });
publishTaskSchema.index({ companyId: 1, status: 1 });
publishTaskSchema.index({ videoTaskId: 1 }, { sparse: true });
publishTaskSchema.index({ posterId: 1 }, { sparse: true });

publishTaskSchema.pre("validate", function migrateLegacyYoutubeFields() {
  if (!String(this.youtubeTitle || "").trim() && this.title) {
    this.youtubeTitle = String(this.title).trim();
  }
  // Defaults may apply "" for missing youtubeDescription/tags on load — still prefer legacy text
  if (!String(this.youtubeDescription || "").trim() && this.description != null) {
    const legacy = String(this.description);
    if (legacy.trim()) this.youtubeDescription = legacy;
  }
  if (!String(this.youtubeTags || "").trim() && this.tags != null) {
    const legacy = String(this.tags);
    if (legacy.trim()) this.youtubeTags = legacy;
  }
});

publishTaskSchema.pre("save", async function assignPosterId() {
  if (this.taskType !== "poster" || this.posterId) return;
  const max = await this.constructor
    .findOne({ posterId: { $ne: null } }, { posterId: 1 })
    .sort({ posterId: -1 })
    .lean();
  this.posterId = max?.posterId ? max.posterId + 1 : 1001;
});

/** On save, prefer youtube* as source of truth and unset legacy aliases. */
publishTaskSchema.pre("save", function clearLegacyYoutubeAliases() {
  if (String(this.youtubeTitle || "").trim()) {
    this.set("title", undefined);
  }
  if (this.youtubeDescription !== undefined) {
    this.set("description", undefined);
  }
  if (this.youtubeTags !== undefined) {
    this.set("tags", undefined);
  }
});

module.exports =
  mongoose.models.PublishTask || mongoose.model("PublishTask", publishTaskSchema);
