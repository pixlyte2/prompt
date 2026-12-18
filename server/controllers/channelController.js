const Channel = require("../models/channel");
const Prompt = require("../models/prompt");
const ChannelComment = require("../models/ChannelComment");
const ChannelTaggedProduct = require("../models/ChannelTaggedProduct");
const mongoose = require("mongoose");

const CHANNEL_LANGUAGES = new Set(["Tamil", "Hindi"]);

function normalizeLanguage(value) {
  if (value == null || value === "") return null;
  const lang = String(value).trim();
  if (!CHANNEL_LANGUAGES.has(lang)) return undefined; // invalid
  return lang;
}

/**
 * Resolve defaultPromptId from the request body.
 * Empty / null clears. When set, prompt must exist for this company and channel.
 * Returns { ok: true, value } or { ok: false, message }.
 */
async function resolveDefaultPromptId(raw, { companyId, channelId }) {
  if (raw === undefined) return { ok: true, value: undefined };
  if (raw === null || raw === "") return { ok: true, value: null };

  const id = String(raw).trim();
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { ok: false, message: "Invalid default prompt" };
  }
  if (!channelId) {
    return { ok: false, message: "Default prompt can only be set after the channel exists" };
  }

  const prompt = await Prompt.findOne({
    _id: id,
    companyId,
    channelId
  }).select("_id");

  if (!prompt) {
    return { ok: false, message: "Default prompt must belong to this channel" };
  }
  return { ok: true, value: prompt._id };
}

/** Channel name with spaces/special chars removed for readable IDs. */
function slugChannelName(name) {
  const slug = String(name || "")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "");
  return slug || "Channel";
}

/** Parse trailing numeric suffix from legacy numbers or Name-1001 strings. */
function publishSeqFromId(id) {
  if (id == null || id === "") return null;
  if (typeof id === "number" && Number.isFinite(id)) return id;
  const str = String(id);
  const hyphen = str.match(/-(\d+)$/);
  if (hyphen) return Number(hyphen[1]);
  if (/^\d+$/.test(str)) return Number(str);
  return null;
}

/** Next numeric suffix for a company (starts at 1001). */
async function nextPublishSeq(companyId) {
  const channels = await Channel.find(
    { companyId, publishChannelId: { $ne: null } },
    { publishChannelId: 1 }
  ).lean();

  let max = 1000;
  for (const c of channels) {
    const seq = publishSeqFromId(c.publishChannelId);
    if (seq != null && seq > max) max = seq;
  }
  return max + 1;
}

/** Build e.g. TechDaily-1001 from channel name + next company seq. */
async function buildPublishChannelId(companyId, name) {
  const slug = slugChannelName(name);
  const seq = await nextPublishSeq(companyId);
  return `${slug}-${seq}`;
}

/**
 * If publish is enabled and no publishChannelId yet, assign one (one-time only).
 * Pass overwrite=true to force a new Name-seq ID (e.g. migrate legacy numeric IDs).
 * Leaving publish off does nothing to the ID.
 */
async function ensurePublishChannelId(channel, publishRequested, overwrite = false) {
  if (!publishRequested) return;
  const hasId =
    channel.publishChannelId != null && channel.publishChannelId !== "";
  if (hasId && !overwrite) return;
  channel.publishChannelId = await buildPublishChannelId(
    channel.companyId,
    channel.name
  );
}

const createChannel = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Channel name required" });

    const exists = await Channel.findOne({
      name,
      companyId: req.user.companyId
    });

    if (exists) return res.status(400).json({ message: "Channel exists" });

    const language = normalizeLanguage(req.body.language);
    if (language === undefined) {
      return res.status(400).json({ message: "Channel language must be Tamil or Hindi" });
    }
    if (!language) {
      return res.status(400).json({ message: "Channel language required" });
    }

    const publish = !!req.body.publish;

    // New channel has no prompts yet — only allow clearing / omitting defaultPromptId
    if (req.body.defaultPromptId !== undefined && req.body.defaultPromptId !== null && req.body.defaultPromptId !== "") {
      return res.status(400).json({
        message: "Default prompt can only be set after the channel has prompts"
      });
    }

    const channel = new Channel({
      name,
      companyId: req.user.companyId,
      createdBy: req.user.id,
      language,
      publish,
      defaultPromptId: null
    });

    await ensurePublishChannelId(channel, publish);
    await channel.save();

    res.json(channel);
  } catch (error) {
    console.error("Create channel error:", error);
    res.status(500).json({ message: "Failed to create channel" });
  }
};

const getChannels = async (req, res) => {
  const channels = await Channel.find({ companyId: req.user.companyId });
  res.json(channels);
};

const updateChannel = async (req, res) => {
  try {
    const channel = await Channel.findOne({
      _id: req.params.id,
      companyId: req.user.companyId
    });

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Name: only update when provided (keeps older clients working)
    if (req.body.name !== undefined) {
      const name = String(req.body.name || "").trim();
      if (!name) return res.status(400).json({ message: "Channel name required" });
      channel.name = name;
    }

    // Language: optional on update for older clients; when sent must be Tamil or Hindi
    if (req.body.language !== undefined) {
      const language = normalizeLanguage(req.body.language);
      if (language === undefined || !language) {
        return res.status(400).json({ message: "Channel language must be Tamil or Hindi" });
      }
      channel.language = language;
    }

    // Publish: optional; generate publishChannelId once when first enabled
    // overwritePublishId regenerates even if an ID already exists
    if (req.body.publish !== undefined) {
      const publish = !!req.body.publish;
      const overwrite = !!req.body.overwritePublishId;
      channel.publish = publish;
      await ensurePublishChannelId(channel, publish, overwrite);
    } else if (req.body.overwritePublishId && channel.publish) {
      await ensurePublishChannelId(channel, true, true);
    }

    if (req.body.defaultPromptId !== undefined) {
      const resolved = await resolveDefaultPromptId(req.body.defaultPromptId, {
        companyId: req.user.companyId,
        channelId: channel._id
      });
      if (!resolved.ok) {
        return res.status(400).json({ message: resolved.message });
      }
      channel.defaultPromptId = resolved.value;
    }

    await channel.save();
    res.json(channel);
  } catch (error) {
    console.error("Update channel error:", error);
    res.status(500).json({ message: "Failed to update channel" });
  }
};

const deleteChannel = async (req, res) => {
  try {
    const channel = await Channel.findOne({
      _id: req.params.id,
      companyId: req.user.companyId
    });

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Delete related prompts using actual channel name
    await Prompt.deleteMany({
      channelName: channel.name,
      companyId: req.user.companyId
    });

    await ChannelComment.deleteMany({
      channelId: channel._id,
      companyId: req.user.companyId
    });

    await ChannelTaggedProduct.deleteMany({
      channelId: channel._id,
      companyId: req.user.companyId
    });

    // Note: Prompt types are no longer tied to channels, so they remain unaffected

    await channel.deleteOne();

    res.status(200).json({ message: "Channel deleted successfully" });

  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ message: "Server error while deleting channel" });
  }
};

module.exports = {
  createChannel,
  getChannels,
  updateChannel,
  deleteChannel
};
