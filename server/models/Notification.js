const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    type: {
      type: String,
      enum: ["publish_assigned", "publish_completed", "info"],
      default: "info",
    },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    link: { type: String, default: "/admin/publish" },
    read: { type: Boolean, default: false },
    meta: {
      publishTaskId: { type: mongoose.Schema.Types.ObjectId, ref: "PublishTask" },
    },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

module.exports =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
