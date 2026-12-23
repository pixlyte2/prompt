const VideoTask = require("../models/VideoTask");
const Channel = require("../models/channel");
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
} = require("../utils/voiceOverCleanup");
const { resolvePublicChannelAlias } = require("../utils/publicVoiceOverChannels");

function resolvePublishChannelIds(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => {
      if (v && typeof v === "object" && v._id) return String(v._id);
      return String(v || "").trim();
    })
    .filter(Boolean);
}

function taskAllowedForVoiceOverSchedule(task) {
  if (!task) return false;
  if (task.status === "completed") return false;
  return Boolean(task.scheduledDate);
}

function channelQueryFromReq(req) {
  return req.query.channel || req.query.Channel || "";
}

async function resolvePublicChannelContext(rawChannel) {
  const alias = resolvePublicChannelAlias(rawChannel);
  if (!alias) {
    return {
      error: {
        status: 400,
        message:
          "Invalid or missing Channel. Use ?Channel=TamilThuli, ?Channel=TTMedia, or ?Channel=TTBharat",
      },
    };
  }

  const channels = await Channel.find({ publish: true })
    .select("_id name language companyId")
    .lean();
  const matched = channels.filter((c) => alias.matchName(c.name));
  const channelIds = matched.map((c) => String(c._id));

  return {
    alias,
    channelIds,
    matchedChannels: matched,
    meta: {
      key: alias.key,
      displayName: alias.displayName,
      scriptField: alias.scriptField,
      scriptLabel: alias.scriptLabel,
      channelIds,
    },
  };
}

function taskMatchesChannelIds(task, channelIds) {
  if (!channelIds?.length) return false;
  const ids = resolvePublishChannelIds(task?.publishChannels);
  if (ids.length === 0) return false;
  const set = new Set(channelIds.map(String));
  return ids.some((id) => set.has(String(id)));
}

async function loadScopedScheduleTask(taskId, channelIds) {
  const task = await VideoTask.findById(taskId);
  if (!task) return { error: { status: 404, message: "Task not found" } };
  if (!taskAllowedForVoiceOverSchedule(task)) {
    return { error: { status: 403, message: "Task is not available for voice-over" } };
  }
  if (!taskMatchesChannelIds(task, channelIds)) {
    return { error: { status: 403, message: "Task is not in the selected channel" } };
  }
  return { task };
}

exports.getMeta = async (req, res) => {
  try {
    const ctx = await resolvePublicChannelContext(channelQueryFromReq(req));
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });
    if (!ctx.channelIds.length) {
      return res.status(404).json({
        message: `No publish-enabled channel found for ${ctx.alias.displayName}`,
      });
    }
    return res.json(ctx.meta);
  } catch (err) {
    console.error("publicVoiceOver getMeta:", err.message);
    return res.status(500).json({ message: "Failed to load channel" });
  }
};

exports.getTasks = async (req, res) => {
  try {
    const ctx = await resolvePublicChannelContext(channelQueryFromReq(req));
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });
    if (!ctx.channelIds.length) {
      return res.json([]);
    }

    const tasks = await VideoTask.find({
      status: { $ne: "completed" },
      scheduledDate: { $ne: null, $exists: true },
      publishChannels: { $in: ctx.channelIds },
    })
      .sort({ scheduledDate: 1 })
      .lean();

    const filtered = tasks.filter((t) => taskMatchesChannelIds(t, ctx.channelIds));
    return res.json(filtered);
  } catch (err) {
    console.error("publicVoiceOver getTasks:", err.message);
    return res.status(500).json({ message: "Failed to load tasks" });
  }
};

exports.uploadVoiceOver = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: "No file uploaded (use field name: file)" });
    }
    const ctx = await resolvePublicChannelContext(channelQueryFromReq(req));
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    const scoped = await loadScopedScheduleTask(req.params.id, ctx.channelIds);
    if (scoped.error) {
      return res.status(scoped.error.status).json({ message: scoped.error.message });
    }
    const { task } = scoped;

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

    return res.json(task);
  } catch (err) {
    console.error("publicVoiceOver upload:", err.message);
    return res.status(500).json({ message: "Failed to upload voice-over" });
  }
};

exports.downloadVoiceOver = async (req, res) => {
  try {
    const ctx = await resolvePublicChannelContext(channelQueryFromReq(req));
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    const scoped = await loadScopedScheduleTask(req.params.id, ctx.channelIds);
    if (scoped.error) {
      return res.status(scoped.error.status).json({ message: scoped.error.message });
    }
    const { task } = scoped;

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
      fileDoc.metadata?.contentType || contentTypeForVoiceOver("", rawName);
    res.setHeader("Content-Type", ct);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(rawName)}`
    );

    const bucket = getBucket();
    const stream = bucket.openDownloadStream(new VoiceOverObjectId(idStr));
    stream.on("error", (streamErr) => {
      if (!res.headersSent) {
        console.error("publicVoiceOver download stream:", streamErr.message);
        res.status(500).json({ message: "Failed to download file" });
      }
    });
    stream.pipe(res);
  } catch (err) {
    console.error("publicVoiceOver download:", err.message);
    if (!res.headersSent) {
      res.status(500).json({ message: "Failed to download voice-over" });
    }
  }
};

exports.deleteVoiceOver = async (req, res) => {
  try {
    const ctx = await resolvePublicChannelContext(channelQueryFromReq(req));
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    const scoped = await loadScopedScheduleTask(req.params.id, ctx.channelIds);
    if (scoped.error) {
      return res.status(scoped.error.status).json({ message: scoped.error.message });
    }

    await clearVoiceOverFromTask(scoped.task);
    return res.json(scoped.task);
  } catch (err) {
    console.error("publicVoiceOver delete:", err.message);
    return res.status(500).json({ message: "Failed to remove voice-over" });
  }
};
