const mongoose = require("mongoose");

const videoTaskSchema = new mongoose.Schema(
  {
    videoId: { type: String, default: "" },
    customVideoId: { type: Number },
    title: { type: String, required: true },
    thumbnail: String,
    channelName: String,
    channelHandle: String,
    channelType: { type: String, required: true },
    views: Number,
    viewsText: String,
    duration: String,
    platform: {
      type: String,
      enum: ["youtube", "instagram", "facebook", "website"],
      default: "youtube",
    },
    contentFormat: {
      type: [String],
      validate: {
        validator: function(arr) {
          const validFormats = ["short", "long"];
          return arr.every(format => validFormats.includes(format));
        },
        message: 'contentFormat must contain only "short" or "long"'
      },
      default: [],
    },
    contentType: {
      type: String,
      enum: ["social", "news", ""],
      default: "",
    },
    assignedTo: {
      type: [String],
      validate: {
        validator: function(arr) {
          return arr.every((assignee) => {
            const value = String(assignee || "");
            if (value === "pooja" || value === "mahalakshmi") return true;
            return /^[a-f0-9]{24}$/i.test(value);
          });
        },
        message: "assignedTo must contain content manager ids",
      },
      default: [],
    },
    /**
     * Prompt channels with Publish enabled that this task targets.
     * Multi-select; empty allowed.
     */
    publishChannels: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Channel" }],
      default: [],
    },
    url: { type: String, default: "" },
    scheduledDate: { type: Date, required: false },
    notes: { type: String, default: "" },
    /** Tamil Thuli Script (existing script field — label only; do not rename) */
    script: { type: String, default: "" },
    /** TT Media Script */
    ttMediaScript: { type: String, default: "" },
    /** TT Bharat Script */
    ttBharatScript: { type: String, default: "" },
    /** GridFS file id (24-char hex) for voice-over audio stored in MongoDB */
    voiceOverStoredName: { type: String, default: "" },
    /** Original client filename for Content-Disposition */
    voiceOverOriginalName: { type: String, default: "" },
    /** When the current voice-over file was uploaded (TTL anchor) */
    voiceOverUploadedAt: { type: Date, default: null },
    /** Auto-delete voice-over at this time (uploadedAt + 10 days); cleared with the file */
    voiceOverExpireAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["todo", "in_progress", "completed"],
      default: "todo",
    },
    completedAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    /** User who last edited title or script (voice-over content update) */
    contentModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    /** Denormalized display name at time of last content edit */
    contentModifiedByName: { type: String, default: "" },
    contentModifiedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

videoTaskSchema.pre("save", async function() {
  if (!this.customVideoId) {
    const maxTask = await this.constructor.findOne(
      { customVideoId: { $ne: null } },
      { customVideoId: 1 }
    ).sort({ customVideoId: -1 });
    
    this.customVideoId = maxTask && maxTask.customVideoId ? maxTask.customVideoId + 1 : 111;
  }
});

videoTaskSchema.index({ status: 1, channelType: 1 });
videoTaskSchema.index({ scheduledDate: 1 });
videoTaskSchema.index({ status: 1, scheduledDate: 1 });
videoTaskSchema.index({ status: 1, completedAt: -1, updatedAt: -1 });
videoTaskSchema.index({ status: 1, updatedAt: -1 });
videoTaskSchema.index(
  { voiceOverExpireAt: 1 },
  {
    partialFilterExpression: {
      voiceOverStoredName: { $exists: true, $type: "string", $gt: "" },
    },
  },
);

/**
 * One-shot migration: rewrite the legacy assignee value `soundarya` to
 * `mahalakshmi` on any existing tasks. Idempotent — after the first run
 * it matches zero documents and is essentially a no-op.
 */
videoTaskSchema.statics.migrateLegacyAssignees = async function migrateLegacyAssignees() {
  try {
    const result = await this.updateMany(
      { assignedTo: "soundarya" },
      { $set: { "assignedTo.$[legacy]": "mahalakshmi" } },
      { arrayFilters: [{ legacy: "soundarya" }] }
    );
    if (result.modifiedCount > 0) {
      console.log(`🔁 VideoTask migration: renamed assignee 'soundarya' → 'mahalakshmi' on ${result.modifiedCount} task(s)`);
    }
    return result.modifiedCount || 0;
  } catch (err) {
    console.error("VideoTask assignee migration failed:", err.message);
    return 0;
  }
};

const ASSIGNEE_SLUG_EMAILS = {
  pooja: "pixlyt.e2@gmail.com",
  mahalakshmi: "mahalakshmi@gmail.com",
};

/** Map slug assignees (pooja / mahalakshmi) to User _ids. Covers scheduled and completed. */
videoTaskSchema.statics.migrateAssigneeSlugsToUsers = async function migrateAssigneeSlugsToUsers() {
  try {
    const User = require("./user");
    let total = 0;
    for (const [slug, email] of Object.entries(ASSIGNEE_SLUG_EMAILS)) {
      const user = await User.findOne({ email: new RegExp(`^${email.replace(/\./g, "\\.")}$`, "i") }).select("_id");
      if (!user) {
        console.warn(`⚠️ Assignee migration: no user for ${email}; leaving slug '${slug}'`);
        continue;
      }
      const id = String(user._id);
      const result = await this.updateMany(
        { assignedTo: slug },
        { $set: { "assignedTo.$[legacy]": id } },
        { arrayFilters: [{ legacy: slug }] }
      );
      const n = result.modifiedCount || 0;
      if (n > 0) {
        console.log(`🔁 VideoTask migration: '${slug}' → ${email} on ${n} task(s)`);
      }
      total += n;
    }
    return total;
  } catch (err) {
    console.error("VideoTask assignee-to-user migration failed:", err.message);
    return 0;
  }
};

videoTaskSchema.statics.initializeCustomVideoIds = async function initializeCustomVideoIds() {
  try {
    const tasks = await this.find({ customVideoId: null }).sort({ createdAt: 1 });
    if (tasks.length === 0) return 0;
    
    const maxTask = await this.findOne(
      { customVideoId: { $ne: null } },
      { customVideoId: 1 }
    ).sort({ customVideoId: -1 });
    
    let nextId = maxTask && maxTask.customVideoId ? maxTask.customVideoId + 1 : 111;
    
    let updatedCount = 0;
    for (const task of tasks) {
      task.customVideoId = nextId++;
      await task.save();
      updatedCount++;
    }
    
    if (updatedCount > 0) {
      console.log(`🔁 VideoTask migration: initialized customVideoIds for ${updatedCount} task(s)`);
    }
    return updatedCount;
  } catch (err) {
    console.error("VideoTask customVideoId initialization failed:", err.message);
    return 0;
  }
};

/**
 * One-shot migration: existing voice-overs without expiry get uploadedAt from updatedAt
 * and expireAt = now + 10 days (full retention window from migration forward).
 */
videoTaskSchema.statics.migrateVoiceOverExpiry = async function migrateVoiceOverExpiry() {
  const { voiceOverExpireAtFrom } = require("../constants/voiceOverRetention");
  try {
    const now = new Date();
    const tasks = await this.find({
      voiceOverStoredName: { $exists: true, $nin: ["", null] },
      $or: [{ voiceOverExpireAt: null }, { voiceOverExpireAt: { $exists: false } }],
    }).select("_id updatedAt voiceOverUploadedAt");

    let updatedCount = 0;
    for (const task of tasks) {
      task.voiceOverUploadedAt = task.voiceOverUploadedAt || task.updatedAt || now;
      task.voiceOverExpireAt = voiceOverExpireAtFrom(now);
      await task.save();
      updatedCount += 1;
    }

    if (updatedCount > 0) {
      console.log(
        `🔁 VideoTask migration: set 10-day voice-over expiry on ${updatedCount} task(s)`,
      );
    }
    return updatedCount;
  } catch (err) {
    console.error("VideoTask voice-over expiry migration failed:", err.message);
    return 0;
  }
};

module.exports = mongoose.model("VideoTask", videoTaskSchema);
