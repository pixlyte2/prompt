const VideoTask = require("../models/VideoTask");
const Channel = require("../models/channel");
const User = require("../models/user");
const { voiceOverExpireAtFrom } = require("../constants/voiceOverRetention");
const {
  contentTypeForVoiceOver,
  defaultVoiceOverOriginalName,
} = require("../utils/voiceOverAllowedFormats");
const {
  deleteVoiceOverGridFs,
  uploadVoiceOverBuffer,
  findVoiceOverFile,
  getBucket,
  isVoiceOverGridFsId,
  ObjectId: VoiceOverObjectId,
} = require("../utils/voiceOverGridfs");
const {
  clearVoiceOverFromTask,
  isVoiceOverExpired,
  purgeExpiredVoiceOvers,
} = require("../utils/voiceOverCleanup");
const { getUserRoles, userHasAnyRole, roleQuery } = require("../utils/roles");

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

function isProductionStaff(userLike) {
  return userHasAnyRole(userLike, "admin", "content_manager", "publisher");
}

function normalizeContentType(value) {
  const v = String(value || "").trim().toLowerCase();
  if (v === "social" || v === "news") return v;
  return "";
}

/**
 * Keep only company channels that have Publish enabled.
 * Accepts ObjectIds or strings; de-dupes; empty list is allowed.
 */
async function normalizePublishChannels(raw, companyId) {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const ids = [
    ...new Set(
      list
        .map((v) => {
          if (v && typeof v === "object" && v._id) return String(v._id);
          return String(v || "").trim();
        })
        .filter((id) => OBJECT_ID_RE.test(id))
    ),
  ];
  if (ids.length === 0) return [];

  const channels = await Channel.find({
    _id: { $in: ids },
    companyId,
    publish: true,
  }).select("_id");

  if (channels.length !== ids.length) {
    const error = new Error(
      "One or more selected channels are invalid or do not have Publish enabled"
    );
    error.status = 400;
    throw error;
  }
  return channels.map((c) => c._id);
}

function requireContentType(value) {
  const v = normalizeContentType(value);
  if (!v) {
    const error = new Error("Select content type: Social or News");
    error.status = 400;
    throw error;
  }
  return v;
}

function normalizeContentFormat(raw) {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return [
    ...new Set(
      list
        .map((v) => String(v || "").trim().toLowerCase())
        .filter((v) => v === "short" || v === "long"),
    ),
  ];
}

function requireContentFormat(raw) {
  const formats = normalizeContentFormat(raw);
  if (!formats.length) {
    const error = new Error("Select content format: Shorts or Long");
    error.status = 400;
    throw error;
  }
  return formats;
}

async function requirePublishChannels(raw, companyId) {
  const normalized = await normalizePublishChannels(raw, companyId);
  if (!normalized.length) {
    const error = new Error("Select at least one Publish channel");
    error.status = 400;
    throw error;
  }
  return normalized;
}

async function normalizeAssignedTo(assignedTo, companyId) {
  if (assignedTo === undefined) return undefined;
  const raw = Array.isArray(assignedTo) ? assignedTo : [assignedTo];
  const values = [...new Set(raw.map((v) => String(v || "").trim()).filter(Boolean))];
  if (values.length === 0) return [];
  if (values.some((v) => !OBJECT_ID_RE.test(v))) {
    const error = new Error("assignedTo must be content manager user ids");
    error.status = 400;
    throw error;
  }
  const users = await User.find({
    _id: { $in: values },
    companyId,
    ...roleQuery("content_manager"),
    active: { $ne: false },
  })
    .select("_id")
    .lean();
  if (users.length !== values.length) {
    const error = new Error("One or more assignees are not active content managers");
    error.status = 400;
    throw error;
  }
  return values;
}

async function stampContentModifier(task, userId) {
  if (!userId) return;
  task.contentModifiedBy = userId;
  task.contentModifiedAt = new Date();
  const user = await User.findById(userId).select("name").lean();
  task.contentModifiedByName = user?.name || "";
}

/** Tasks shown on the Voice-over page: scheduled date set and not completed */
function taskAllowedForVoiceOverSchedule(task) {
  if (!task) return false;
  if (task.status === "completed") return false;
  return Boolean(task.scheduledDate);
}

/** Completed Production Hub tasks eligible for VO Training downloads */
function taskAllowedForVoTraining(task) {
  if (!task || task.status !== "completed") return false;
  return Boolean(String(task.script ?? "").trim()) &&
    Boolean(String(task.voiceOverStoredName ?? "").trim());
}

/** @returns {boolean} true if response was sent (403) */
function rejectVoiceOverOutOfScope(req, res, task, options = {}) {
  if (isProductionStaff(req.user)) return false;

  const roles = getUserRoles(req.user);
  const isVo = roles.includes("voice_over");
  const isVoTraining = roles.includes("voice_over_training");

  if (isVo && !isVoTraining) {
    if (taskAllowedForVoiceOverSchedule(task)) return false;
    res.status(403).json({
      message: "Voice-over role can only access scheduled, non-completed production tasks",
    });
    return true;
  }
  if (isVoTraining && !isVo) {
    if (options.allowTraining && taskAllowedForVoTraining(task)) return false;
    res.status(403).json({
      message: "Voice-over training role can only download completed training tasks",
    });
    return true;
  }
  if (isVo && isVoTraining) {
    if (
      taskAllowedForVoiceOverSchedule(task) ||
      (options.allowTraining && taskAllowedForVoTraining(task))
    ) {
      return false;
    }
    res.status(403).json({
      message: "Not authorized for this voice-over task",
    });
    return true;
  }
  return false;
}

function localDateKey(d) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Lightweight counts for dashboard / hub ribbon (same rules as Production Hub client).
 */
exports.getTaskStats = async (req, res) => {
  try {
    const todayKey = localDateKey(new Date());
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndKey = localDateKey(weekEnd);

    const offsetMinutes = -new Date().getTimezoneOffset();
    const hours = Math.floor(Math.abs(offsetMinutes) / 60);
    const minutes = Math.abs(offsetMinutes) % 60;
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const tzOffset = `${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

    const [stats] = await VideoTask.aggregate([
      {
        $project: {
          status: 1,
          dateKey: {
            $cond: {
              if: { $eq: [{ $type: "$scheduledDate" }, "date"] },
              then: { $dateToString: { format: "%Y-%m-%d", date: "$scheduledDate", timezone: tzOffset } },
              else: ""
            }
          }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] }
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "completed"] },
                    { $ne: ["$dateKey", ""] },
                    { $lt: ["$dateKey", todayKey] }
                  ]
                },
                1,
                0
              ]
            }
          },
          today: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "completed"] },
                    { $eq: ["$dateKey", todayKey] }
                  ]
                },
                1,
                0
              ]
            }
          },
          thisWeek: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "completed"] },
                    { $ne: ["$dateKey", ""] },
                    { $gte: ["$dateKey", todayKey] },
                    { $lte: ["$dateKey", weekEndKey] }
                  ]
                },
                1,
                0
              ]
            }
          },
          backlog: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "completed"] },
                    { $eq: ["$dateKey", ""] }
                  ]
                },
                1,
                0
              ]
            }
          },
          scheduled: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "completed"] },
                    { $ne: ["$dateKey", ""] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const result = stats ? {
      overdue: stats.overdue,
      today: stats.today,
      thisWeek: stats.thisWeek,
      backlog: stats.backlog,
      scheduled: stats.scheduled,
      completed: stats.completed,
      active: stats.total - stats.completed
    } : {
      overdue: 0,
      today: 0,
      thisWeek: 0,
      backlog: 0,
      scheduled: 0,
      completed: 0,
      active: 0
    };

    res.json(result);
  } catch (err) {
    console.error("getTaskStats error:", err.message);
    res.status(500).json({ message: "Failed to load task stats" });
  }
};

exports.getTasks = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.channelType) filter.channelType = req.query.channelType;

    const bucket = typeof req.query.bucket === "string" ? req.query.bucket.trim() : "";

    if (!isProductionStaff(req.user)) {
      const roles = getUserRoles(req.user);
      const canSchedule = roles.includes("voice_over");
      const canTraining = roles.includes("voice_over_training");
      if (canSchedule || canTraining) {
        if (bucket === "schedule" && !canSchedule) {
          return res.status(403).json({ message: "Not authorized to load this task list" });
        }
        if (bucket === "vo-training" && !canTraining) {
          return res.status(403).json({ message: "Not authorized to load this task list" });
        }
        if (bucket !== "schedule" && bucket !== "vo-training") {
          return res.status(403).json({ message: "Not authorized to load this task list" });
        }
      }
    }

    let limit;
    if (bucket === "schedule") {
      filter.status = { $ne: "completed" };
      filter.scheduledDate = { $ne: null, $exists: true };
    } else if (bucket === "backlog") {
      filter.status = { $ne: "completed" };
      filter.$or = [
        { scheduledDate: null },
        { scheduledDate: { $exists: false } },
      ];
    } else if (bucket === "completed") {
      filter.status = "completed";
    } else if (bucket === "vo-training") {
      filter.status = "completed";
      filter.script = { $exists: true, $nin: ["", null] };
      filter.voiceOverStoredName = { $exists: true, $nin: ["", null] };
      limit = 10;
    } else if (bucket !== "") {
      return res.status(400).json({ message: "Invalid bucket. Use schedule, backlog, completed, or vo-training." });
    }

    const sort = bucket === "completed" || bucket === "vo-training"
      ? { completedAt: -1, updatedAt: -1 }
      : bucket === "backlog"
        ? { updatedAt: -1 }
        : { scheduledDate: 1 };

    let query = VideoTask.find(filter).sort(sort);
    if (limit) query = query.limit(limit);
    const tasks = await query.lean();

    if (bucket === "vo-training") {
      const filtered = tasks.filter(taskAllowedForVoTraining);
      return res.json(filtered.slice(0, 10));
    }

    res.json(tasks);
  } catch (err) {
    console.error("getTasks error:", err.message);
    res.status(500).json({ message: "Failed to load tasks" });
  }
};

exports.createTask = async (req, res) => {
  try {
    const {
      videoId, title, thumbnail, channelName, channelHandle,
      channelType, views, viewsText, duration, scheduledDate, notes, script,
      ttMediaScript, ttBharatScript,
      platform, url, contentFormat, assignedTo, contentType, publishChannels,
    } = req.body;

    if (!title || !channelType) {
      return res.status(400).json({ message: "title and channelType are required" });
    }

    if (url && url.trim()) {
      const existingTask = await VideoTask.findOne({ url: url.trim() });
      if (existingTask) {
        const statusMap = {
          todo: "Pending",
          in_progress: "In Progress",
          completed: "Completed",
        };
        const statusLabel = statusMap[existingTask.status] || existingTask.status;
        const dateStr = existingTask.scheduledDate ? new Date(existingTask.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Backlog";
        return res.status(400).json({
          message: `Duplicate URL! This is already saved as '${statusLabel}' (Date: ${dateStr}).`,
        });
      }
    }

    const normalizedAssignees = await normalizeAssignedTo(assignedTo || [], req.user.companyId);
    const normalizedPublishChannels = await requirePublishChannels(
      publishChannels,
      req.user.companyId
    );

    const task = await VideoTask.create({
      videoId: videoId || "",
      title, thumbnail, channelName, channelHandle,
      channelType, views, viewsText, duration,
      platform: platform || "youtube",
      contentFormat: requireContentFormat(contentFormat),
      contentType: requireContentType(contentType),
      assignedTo: normalizedAssignees,
      publishChannels: normalizedPublishChannels,
      url: url || "",
      scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
      notes: notes || "",
      script: script || "",
      ttMediaScript: ttMediaScript || "",
      ttBharatScript: ttBharatScript || "",
      createdBy: req.user._id,
    });
    res.status(201).json(task);
  } catch (err) {
    console.error("createTask error:", err.message);
    res.status(err.status || 500).json({ message: err.message || "Failed to create task" });
  }
};

exports.updateTask = async (req, res) => {
  try {
    const task = await VideoTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const roles = getUserRoles(req.user);
    const voOnly =
      !isProductionStaff(req.user) &&
      (roles.includes("voice_over") || roles.includes("voice_over_training"));

    if (voOnly && roles.includes("voice_over_training") && !roles.includes("voice_over")) {
      return res.status(403).json({ message: "Not authorized to update tasks" });
    }

    if (voOnly && roles.includes("voice_over")) {
      if (rejectVoiceOverOutOfScope(req, res, task)) return;

      const { title, script } = req.body;

      let contentChanged = false;

      if (title !== undefined) {
        const trimmed = String(title).trim();
        if (!trimmed) {
          return res.status(400).json({ message: "title cannot be empty" });
        }
        if (trimmed.length > 200) {
          return res.status(400).json({ message: "title must be 200 characters or fewer" });
        }
        if (trimmed !== task.title) contentChanged = true;
        task.title = trimmed;
      }
      if (script !== undefined) {
        const nextScript = String(script);
        if (nextScript !== task.script) contentChanged = true;
        task.script = nextScript;
      }

      if (contentChanged) {
        await stampContentModifier(task, req.user._id || req.user.id);
      }

      await task.save();
      return res.json(task);
    }

    const {
      status, scheduledDate, notes, script, ttMediaScript, ttBharatScript, title, url, videoId,
      platform, contentFormat, assignedTo, contentType, channelType, channelName, channelHandle,
      thumbnail, views, viewsText, duration, publishChannels,
    } = req.body;

    if (url && url.trim()) {
      const existingTask = await VideoTask.findOne({
        url: url.trim(),
        _id: { $ne: req.params.id },
      });
      if (existingTask) {
        const statusMap = {
          todo: "Pending",
          in_progress: "In Progress",
          completed: "Completed",
        };
        const statusLabel = statusMap[existingTask.status] || existingTask.status;
        const dateStr = existingTask.scheduledDate ? new Date(existingTask.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Backlog";
        return res.status(400).json({
          message: `Duplicate URL! This is already saved as '${statusLabel}' (Date: ${dateStr}).`,
        });
      }
    }

    if (status) {
      task.status = status;
      if (status === "completed") task.completedAt = new Date();
      else task.completedAt = null;
    }
    if (scheduledDate !== undefined) {
      task.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    }
    const titleChanged = title !== undefined && title !== task.title;
    const scriptChanged = script !== undefined && script !== task.script;

    if (notes !== undefined) task.notes = notes;
    if (script !== undefined) task.script = script;
    if (ttMediaScript !== undefined) task.ttMediaScript = ttMediaScript;
    if (ttBharatScript !== undefined) task.ttBharatScript = ttBharatScript;
    if (title !== undefined) task.title = title;

    if (titleChanged || scriptChanged) {
      await stampContentModifier(task, req.user._id || req.user.id);
    }
    if (url !== undefined) task.url = url;
    if (videoId !== undefined) task.videoId = videoId;
    if (platform !== undefined) task.platform = platform;
    if (contentFormat !== undefined) task.contentFormat = requireContentFormat(contentFormat);
    if (contentType !== undefined) task.contentType = requireContentType(contentType);
    if (assignedTo !== undefined) {
      task.assignedTo = await normalizeAssignedTo(assignedTo, req.user.companyId);
    }
    if (publishChannels !== undefined) {
      task.publishChannels = await requirePublishChannels(
        publishChannels,
        req.user.companyId
      );
    }
    if (channelType !== undefined) task.channelType = channelType;
    if (channelName !== undefined) task.channelName = channelName;
    if (channelHandle !== undefined) task.channelHandle = channelHandle;
    if (thumbnail !== undefined) task.thumbnail = thumbnail;
    if (views !== undefined) task.views = views;
    if (viewsText !== undefined) task.viewsText = viewsText;
    if (duration !== undefined) task.duration = duration;

    await task.save();
    res.json(task);
  } catch (err) {
    console.error("updateTask error:", err.message);
    res.status(err.status || 500).json({ message: err.message || "Failed to update task" });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    const task = await VideoTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    await deleteVoiceOverGridFs(task.voiceOverStoredName);
    await task.deleteOne();
    res.json({ message: "Task deleted" });
  } catch (err) {
    console.error("deleteTask error:", err.message);
    res.status(500).json({ message: "Failed to delete task" });
  }
};

exports.deleteManyTasks = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids)) {
      return res.status(400).json({ message: "ids array is required" });
    }
    const tasks = await VideoTask.find({ _id: { $in: ids } }).lean();
    for (const t of tasks) {
      await deleteVoiceOverGridFs(t.voiceOverStoredName);
    }
    await VideoTask.deleteMany({ _id: { $in: ids } });
    res.json({ message: `${ids.length} tasks deleted` });
  } catch (err) {
    console.error("deleteManyTasks error:", err.message);
    res.status(500).json({ message: "Failed to delete tasks" });
  }
};

exports.uploadVoiceOver = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: "No file uploaded (use field name: file)" });
    }
    const task = await VideoTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }
    if (rejectVoiceOverOutOfScope(req, res, task)) return;

    const prevId = task.voiceOverStoredName;
    let newIdHex = null;
    const uploadedAt = new Date();
    const expireAt = voiceOverExpireAtFrom(uploadedAt);
    try {
      const newId = await uploadVoiceOverBuffer(req.file.buffer, {
        originalName: req.file.originalname,
        contentType: req.file.mimetype,
        taskMongoId: task._id,
        expireAt,
      });
      newIdHex = String(newId);
      task.voiceOverStoredName = newIdHex;
      task.voiceOverOriginalName =
        req.file.originalname || defaultVoiceOverOriginalName(req.file.originalname);
      task.voiceOverUploadedAt = uploadedAt;
      task.voiceOverExpireAt = expireAt;
      await task.save();
    } catch (inner) {
      if (newIdHex) await deleteVoiceOverGridFs(newIdHex);
      throw inner;
    }

    if (prevId && prevId !== newIdHex) {
      await deleteVoiceOverGridFs(prevId);
    }

    res.json(task);
  } catch (err) {
    console.error("uploadVoiceOver error:", err.message);
    res.status(500).json({ message: "Failed to upload voice-over" });
  }
};

exports.downloadVoiceOver = async (req, res) => {
  try {
    const task = await VideoTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }
    if (rejectVoiceOverOutOfScope(req, res, task, { allowTraining: true })) return;
    if (!task?.voiceOverStoredName?.trim()) {
      return res.status(404).json({ message: "No voice-over file for this task" });
    }
    if (isVoiceOverExpired(task)) {
      await clearVoiceOverFromTask(task);
      return res.status(410).json({
        message: "Voice-over file expired (10-day retention). Please upload again.",
      });
    }
    const idStr = String(task.voiceOverStoredName).trim();
    if (!isVoiceOverGridFsId(idStr)) {
      return res.status(404).json({ message: "No voice-over file for this task" });
    }

    const fileDoc = await findVoiceOverFile(idStr);
    if (!fileDoc) {
      return res.status(404).json({
        message: "Voice-over file is missing in the database. Please upload again.",
      });
    }

    const rawName =
      String(task.voiceOverOriginalName || "").trim() ||
      String(fileDoc.filename || "").trim() ||
      defaultVoiceOverOriginalName(fileDoc.filename);
    const asciiName = rawName.replace(/[^\x20-\x7E]/g, "_");
    const ct =
      fileDoc.metadata?.contentType ||
      contentTypeForVoiceOver("", rawName);
    res.setHeader("Content-Type", ct);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(rawName)}`,
    );

    const bucket = getBucket();
    const stream = bucket.openDownloadStream(new VoiceOverObjectId(idStr));
    stream.on("error", (streamErr) => {
      if (!res.headersSent) {
        console.error("downloadVoiceOver stream:", streamErr.message);
        res.status(500).json({ message: "Failed to download file" });
      }
    });
    stream.pipe(res);
  } catch (err) {
    console.error("downloadVoiceOver error:", err.message);
    if (!res.headersSent) {
      res.status(500).json({ message: "Failed to download voice-over" });
    }
  }
};

exports.deleteVoiceOver = async (req, res) => {
  try {
    const task = await VideoTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (rejectVoiceOverOutOfScope(req, res, task)) return;
    await clearVoiceOverFromTask(task);
    res.json(task);
  } catch (err) {
    console.error("deleteVoiceOver error:", err.message);
    res.status(500).json({ message: "Failed to remove voice-over" });
  }
};

/** Cron / ops: purge voice-overs past voiceOverExpireAt. Auth via CRON_SECRET Bearer token. */
exports.purgeExpiredVoiceOversCron = async (req, res) => {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = String(req.headers.authorization || "");
    if (!secret || auth !== `Bearer ${secret}`) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const purged = await purgeExpiredVoiceOvers();
    res.json({ purged });
  } catch (err) {
    console.error("purgeExpiredVoiceOversCron error:", err.message);
    res.status(500).json({ message: "Voice-over purge failed" });
  }
};
