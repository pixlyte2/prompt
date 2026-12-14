const PublishTask = require("../models/PublishTask");
const VideoTask = require("../models/VideoTask");
const User = require("../models/user");
const Notification = require("../models/Notification");
const {
  getUserRoles,
  userHasAnyRole,
  roleQuery,
} = require("../utils/roles");

function userId(userLike) {
  return userLike?._id || userLike?.id;
}

function isPublishStaff(userLike) {
  return userHasAnyRole(userLike, "admin", "content_manager", "publisher");
}

function isAdminOrCm(userLike) {
  return userHasAnyRole(userLike, "admin", "content_manager");
}

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function endOfUtcDay(d = new Date()) {
  const s = startOfUtcDay(d);
  return new Date(s.getTime() + 24 * 60 * 60 * 1000);
}

async function listActivePublishers(companyId) {
  const filter = {
    ...roleQuery("publisher"),
    active: { $ne: false },
  };
  if (companyId) filter.companyId = companyId;
  return User.find(filter).select("_id name email").sort({ name: 1 }).lean();
}

/**
 * Pick the publisher with the fewest publish tasks created today (UTC calendar day).
 * Ties break by name, then _id.
 */
async function pickEqualDailyAssignee(companyId) {
  const publishers = await listActivePublishers(companyId);
  if (!publishers.length) {
    const err = new Error("No active publishers available to assign");
    err.status = 400;
    throw err;
  }

  const dayStart = startOfUtcDay();
  const dayEnd = endOfUtcDay();
  const countFilter = {
    createdAt: { $gte: dayStart, $lt: dayEnd },
  };
  if (companyId) countFilter.companyId = companyId;

  const counts = await PublishTask.aggregate([
    { $match: countFilter },
    { $group: { _id: "$assignedTo", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  const ranked = [...publishers].sort((a, b) => {
    const ca = countMap.get(String(a._id)) || 0;
    const cb = countMap.get(String(b._id)) || 0;
    if (ca !== cb) return ca - cb;
    const na = String(a.name || a.email || "").toLowerCase();
    const nb = String(b.name || b.email || "").toLowerCase();
    if (na !== nb) return na.localeCompare(nb);
    return String(a._id).localeCompare(String(b._id));
  });

  return ranked[0];
}

async function createAssignmentNotification({ assignee, task, companyId }) {
  const typeLabel =
    task.taskType === "poster"
      ? `Poster P-${task.posterId}`
      : "Production Hub publish";
  await Notification.create({
    userId: assignee._id,
    companyId: companyId || undefined,
    type: "publish_assigned",
    title: "New publish task assigned",
    message: `${typeLabel}: ${task.youtubeTitle}`,
    link: "/admin/publish",
    meta: { publishTaskId: task._id },
  });
}

/**
 * Normalize YouTube metadata on API responses.
 * Legacy publish docs may have stored YouTube title/description/tags as
 * `title` / `description` / `tags` — map those into youtube* and drop the
 * ambiguous top-level keys so clients never confuse them with VideoTask.title.
 */
function applyLegacyYoutubeFields(obj) {
  if (!obj || typeof obj !== "object") return obj;

  const ytTitle = String(obj.youtubeTitle || "").trim();
  const legacyTitle = String(obj.title || "").trim();
  if (!ytTitle && legacyTitle) {
    obj.youtubeTitle = legacyTitle;
  }

  if (!String(obj.youtubeDescription || "").trim() && obj.description != null) {
    const legacy = String(obj.description);
    if (legacy.trim()) obj.youtubeDescription = legacy;
  }

  if (!String(obj.youtubeTags || "").trim() && obj.tags != null) {
    const legacy = String(obj.tags);
    if (legacy.trim()) obj.youtubeTags = legacy;
  }

  // Avoid shadowing populated Production Hub title with a publish-level `title`
  if (Object.prototype.hasOwnProperty.call(obj, "title")) {
    delete obj.title;
  }
  if (Object.prototype.hasOwnProperty.call(obj, "description")) {
    delete obj.description;
  }
  if (Object.prototype.hasOwnProperty.call(obj, "tags")) {
    delete obj.tags;
  }

  return obj;
}

function serializeTask(task, videoTask) {
  const obj = typeof task.toObject === "function" ? task.toObject() : { ...task };
  applyLegacyYoutubeFields(obj);
  if (videoTask) {
    obj.videoTask = {
      _id: videoTask._id,
      title: videoTask.title,
      customVideoId: videoTask.customVideoId,
      status: videoTask.status,
      url: videoTask.url,
      channelName: videoTask.channelName,
      platform: videoTask.platform,
      scheduledDate: videoTask.scheduledDate,
      thumbnail: videoTask.thumbnail,
    };
  }
  return obj;
}

/** Resolve YouTube fields from body — prefer youtube*; accept legacy aliases. */
function resolveYoutubeFromBody(body = {}) {
  const youtubeTitle = String(
    body.youtubeTitle !== undefined ? body.youtubeTitle : body.title ?? ""
  ).trim();
  const youtubeDescription = String(
    body.youtubeDescription !== undefined
      ? body.youtubeDescription
      : body.description ?? ""
  );
  const youtubeTags = String(
    body.youtubeTags !== undefined ? body.youtubeTags : body.tags ?? ""
  );
  return { youtubeTitle, youtubeDescription, youtubeTags };
}

exports.getPublishers = async (req, res) => {
  try {
    const publishers = await listActivePublishers(req.user.companyId);
    res.json(publishers);
  } catch (err) {
    console.error("getPublishers error:", err.message);
    res.status(500).json({ message: "Failed to load publishers" });
  }
};

exports.getSuggestedAssignee = async (req, res) => {
  try {
    const assignee = await pickEqualDailyAssignee(req.user.companyId);
    res.json(assignee);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || "Failed to suggest assignee" });
  }
};

/** Open Production Hub tasks not already linked to an in-progress publish task */
exports.getEligibleVideoTasks = async (req, res) => {
  try {
    const linked = await PublishTask.find({
      taskType: "production_hub",
      status: "in_progress",
      videoTaskId: { $ne: null },
    })
      .select("videoTaskId")
      .lean();
    const linkedIds = linked.map((t) => t.videoTaskId);

    const tasks = await VideoTask.find({
      status: { $ne: "completed" },
      ...(linkedIds.length ? { _id: { $nin: linkedIds } } : {}),
    })
      .sort({ scheduledDate: 1, updatedAt: -1 })
      .select(
        "title customVideoId status url channelName platform scheduledDate thumbnail contentFormat"
      )
      .lean();

    res.json(tasks);
  } catch (err) {
    console.error("getEligibleVideoTasks error:", err.message);
    res.status(500).json({ message: "Failed to load eligible tasks" });
  }
};

exports.getTasks = async (req, res) => {
  try {
    if (!isPublishStaff(req.user)) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const bucket =
      typeof req.query.bucket === "string" ? req.query.bucket.trim() : "in_progress";
    const filter = {};
    if (req.user.companyId) filter.companyId = req.user.companyId;

    if (bucket === "in_progress") {
      filter.status = "in_progress";
    } else if (bucket === "completed") {
      filter.status = "completed";
    } else if (bucket !== "all") {
      return res
        .status(400)
        .json({ message: "Invalid bucket. Use in_progress, completed, or all." });
    }

    // Publishers (without admin/CM) only see their assigned tasks
    if (!isAdminOrCm(req.user) && userHasAnyRole(req.user, "publisher")) {
      filter.assignedTo = userId(req.user);
    }

    const sort =
      bucket === "completed"
        ? { completedAt: -1, updatedAt: -1 }
        : { createdAt: -1 };

    const tasks = await PublishTask.find(filter)
      .sort(sort)
      .populate("assignedTo", "name email")
      .lean();

    const videoIds = tasks
      .filter((t) => t.videoTaskId)
      .map((t) => t.videoTaskId);
    let videoMap = new Map();
    if (videoIds.length) {
      const videos = await VideoTask.find({ _id: { $in: videoIds } })
        .select(
          "title customVideoId status url channelName platform scheduledDate thumbnail"
        )
        .lean();
      videoMap = new Map(videos.map((v) => [String(v._id), v]));
    }

    res.json(
      tasks.map((t) =>
        serializeTask(t, t.videoTaskId ? videoMap.get(String(t.videoTaskId)) : null)
      )
    );
  } catch (err) {
    console.error("getPublishTasks error:", err.message);
    res.status(500).json({ message: "Failed to load publish tasks" });
  }
};

exports.getStats = async (req, res) => {
  try {
    const base = {};
    if (req.user.companyId) base.companyId = req.user.companyId;
    if (!isAdminOrCm(req.user) && userHasAnyRole(req.user, "publisher")) {
      base.assignedTo = userId(req.user);
    }

    const [inProgress, completed] = await Promise.all([
      PublishTask.countDocuments({ ...base, status: "in_progress" }),
      PublishTask.countDocuments({ ...base, status: "completed" }),
    ]);
    res.json({ inProgress, completed, active: inProgress });
  } catch (err) {
    res.status(500).json({ message: "Failed to load stats" });
  }
};

exports.createTask = async (req, res) => {
  try {
    if (!isAdminOrCm(req.user)) {
      return res.status(403).json({ message: "Only admins and content managers can add publish tasks" });
    }

    const { taskType, videoTaskId, assignedTo } = req.body;
    const { youtubeTitle, youtubeDescription, youtubeTags } =
      resolveYoutubeFromBody(req.body);

    if (!taskType || !["production_hub", "poster"].includes(taskType)) {
      return res.status(400).json({ message: "taskType must be production_hub or poster" });
    }

    if (!youtubeTitle) {
      return res.status(400).json({ message: "YouTube title is required" });
    }

    let resolvedVideoTaskId = null;
    if (taskType === "production_hub") {
      if (!videoTaskId) {
        return res.status(400).json({ message: "Select a Production Hub task" });
      }
      const video = await VideoTask.findById(videoTaskId).lean();
      if (!video) {
        return res.status(404).json({ message: "Production Hub task not found" });
      }
      if (video.status === "completed") {
        return res.status(400).json({ message: "That Production Hub task is already completed" });
      }
      const existing = await PublishTask.findOne({
        taskType: "production_hub",
        videoTaskId,
        status: "in_progress",
      }).lean();
      if (existing) {
        return res.status(400).json({
          message: "An in-progress publish task already exists for that Production Hub task",
        });
      }
      resolvedVideoTaskId = video._id;
    }

    let assignee;
    if (assignedTo) {
      const publishers = await listActivePublishers(req.user.companyId);
      assignee = publishers.find((p) => String(p._id) === String(assignedTo));
      if (!assignee) {
        return res.status(400).json({ message: "Assignee must be an active publisher" });
      }
    } else {
      assignee = await pickEqualDailyAssignee(req.user.companyId);
    }

    const task = await PublishTask.create({
      taskType,
      videoTaskId: resolvedVideoTaskId,
      youtubeTitle,
      youtubeDescription,
      youtubeTags,
      assignedTo: assignee._id,
      assignedToName: assignee.name || assignee.email || "",
      status: "in_progress",
      createdBy: userId(req.user),
      companyId: req.user.companyId,
    });

    await createAssignmentNotification({
      assignee,
      task,
      companyId: req.user.companyId,
    });

    const populated = await PublishTask.findById(task._id)
      .populate("assignedTo", "name email")
      .lean();

    let videoTask = null;
    if (resolvedVideoTaskId) {
      videoTask = await VideoTask.findById(resolvedVideoTaskId)
        .select(
          "title customVideoId status url channelName platform scheduledDate thumbnail"
        )
        .lean();
    }

    res.status(201).json(serializeTask(populated, videoTask));
  } catch (err) {
    console.error("createPublishTask error:", err.message);
    res.status(err.status || 500).json({ message: err.message || "Failed to create publish task" });
  }
};

exports.updateTask = async (req, res) => {
  try {
    const task = await PublishTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Publish task not found" });
    if (
      req.user.companyId &&
      task.companyId &&
      String(task.companyId) !== String(req.user.companyId)
    ) {
      return res.status(404).json({ message: "Publish task not found" });
    }

    const roles = getUserRoles(req.user);
    const publisherOnly =
      !isAdminOrCm(req.user) && roles.includes("publisher");

    if (publisherOnly && String(task.assignedTo) !== String(userId(req.user))) {
      return res.status(403).json({ message: "Not authorized to update this task" });
    }

    const { status, assignedTo } = req.body;
    const bodyHasYoutubeTitle =
      req.body.youtubeTitle !== undefined || req.body.title !== undefined;
    const bodyHasYoutubeDescription =
      req.body.youtubeDescription !== undefined ||
      req.body.description !== undefined;
    const bodyHasYoutubeTags =
      req.body.youtubeTags !== undefined || req.body.tags !== undefined;
    const resolvedMeta = resolveYoutubeFromBody(req.body);

    if (publisherOnly) {
      // Publishers can mark complete/reopen, and edit YouTube metadata on their in_progress tasks
      const wantsMeta =
        bodyHasYoutubeTitle || bodyHasYoutubeDescription || bodyHasYoutubeTags;
      if (wantsMeta && task.status !== "in_progress") {
        return res
          .status(403)
          .json({ message: "Publishers can only edit YouTube fields on in-progress tasks" });
      }
      if (bodyHasYoutubeTitle) {
        if (!resolvedMeta.youtubeTitle) {
          return res.status(400).json({ message: "YouTube title cannot be empty" });
        }
        task.youtubeTitle = resolvedMeta.youtubeTitle;
      }
      if (bodyHasYoutubeDescription) {
        task.youtubeDescription = resolvedMeta.youtubeDescription;
      }
      if (bodyHasYoutubeTags) {
        task.youtubeTags = resolvedMeta.youtubeTags;
      }
      if (status !== undefined) {
        if (!["in_progress", "completed"].includes(status)) {
          return res.status(400).json({ message: "Invalid status" });
        }
        if (status !== task.status) {
          task.status = status;
          task.completedAt = status === "completed" ? new Date() : null;
        }
      }
      if (assignedTo !== undefined) {
        return res.status(403).json({ message: "Publishers cannot reassign tasks" });
      }
    } else {
      if (bodyHasYoutubeTitle) {
        if (!resolvedMeta.youtubeTitle) {
          return res.status(400).json({ message: "YouTube title cannot be empty" });
        }
        task.youtubeTitle = resolvedMeta.youtubeTitle;
      }
      if (bodyHasYoutubeDescription) {
        task.youtubeDescription = resolvedMeta.youtubeDescription;
      }
      if (bodyHasYoutubeTags) {
        task.youtubeTags = resolvedMeta.youtubeTags;
      }
      if (status !== undefined) {
        if (!["in_progress", "completed"].includes(status)) {
          return res.status(400).json({ message: "Invalid status" });
        }
        if (status !== task.status) {
          task.status = status;
          task.completedAt = status === "completed" ? new Date() : null;
        }
      }
      if (assignedTo !== undefined) {
        const publishers = await listActivePublishers(req.user.companyId);
        const next = publishers.find((p) => String(p._id) === String(assignedTo));
        if (!next) {
          return res.status(400).json({ message: "Assignee must be an active publisher" });
        }
        const prevId = String(task.assignedTo);
        task.assignedTo = next._id;
        task.assignedToName = next.name || next.email || "";
        if (prevId !== String(next._id) && task.status === "in_progress") {
          await createAssignmentNotification({
            assignee: next,
            task,
            companyId: req.user.companyId,
          });
        }
      }
    }

    await task.save();

    const populated = await PublishTask.findById(task._id)
      .populate("assignedTo", "name email")
      .lean();
    let videoTask = null;
    if (populated.videoTaskId) {
      videoTask = await VideoTask.findById(populated.videoTaskId)
        .select(
          "title customVideoId status url channelName platform scheduledDate thumbnail"
        )
        .lean();
    }

    res.json(serializeTask(populated, videoTask));
  } catch (err) {
    console.error("updatePublishTask error:", err.message);
    res.status(500).json({ message: err.message || "Failed to update publish task" });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    if (!isAdminOrCm(req.user)) {
      return res.status(403).json({ message: "Only admins and content managers can delete publish tasks" });
    }
    const filter = { _id: req.params.id };
    if (req.user.companyId) filter.companyId = req.user.companyId;
    const task = await PublishTask.findOneAndDelete(filter);
    if (!task) return res.status(404).json({ message: "Publish task not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete publish task" });
  }
};
