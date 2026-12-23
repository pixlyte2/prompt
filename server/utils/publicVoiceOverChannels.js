/**
 * Public Voice-over channel aliases from ?Channel= query.
 * TamilThuli | TTMedia | TTBharat (case/spacing insensitive)
 */

function normalizeChannelKey(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

const PUBLIC_CHANNEL_ALIASES = {
  tamilthuli: {
    key: "TamilThuli",
    displayName: "Tamil Thuli",
    scriptField: "script",
    scriptLabel: "Tamil Thuli Script",
    matchName(name) {
      const n = String(name || "").trim().toLowerCase();
      return n.includes("thuli") || normalizeChannelKey(name) === "tamilthuli";
    },
  },
  ttmedia: {
    key: "TTMedia",
    displayName: "TT Media",
    scriptField: "ttMediaScript",
    scriptLabel: "TT Media Script",
    matchName(name) {
      const n = String(name || "").trim().toLowerCase();
      return n.includes("media") && !n.includes("bharat");
    },
  },
  ttbharat: {
    key: "TTBharat",
    displayName: "TT Bharat",
    scriptField: "ttBharatScript",
    scriptLabel: "TT Bharat Script",
    matchName(name) {
      const n = String(name || "").trim().toLowerCase();
      return n.includes("bharat");
    },
  },
};

function resolvePublicChannelAlias(raw) {
  const key = normalizeChannelKey(raw);
  if (!key) return null;
  return PUBLIC_CHANNEL_ALIASES[key] || null;
}

module.exports = {
  normalizeChannelKey,
  PUBLIC_CHANNEL_ALIASES,
  resolvePublicChannelAlias,
};
