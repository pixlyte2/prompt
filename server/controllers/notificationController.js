const Notification = require("../models/Notification");

function userId(userLike) {
  return userLike?._id || userLike?.id;
}

exports.getMyNotifications = async (req, res) => {
  try {
    const uid = userId(req.user);
    const limit = Math.min(parseInt(req.query.limit, 10) || 40, 100);
    const unreadOnly = String(req.query.unreadOnly || "") === "true";

    const filter = { userId: uid };
    if (unreadOnly) filter.read = false;

    const [items, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ userId: uid, read: false }),
    ]);

    res.json({ items, unreadCount });
  } catch (err) {
    console.error("getMyNotifications error:", err.message);
    res.status(500).json({ message: "Failed to load notifications" });
  }
};

exports.markRead = async (req, res) => {
  try {
    const note = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: userId(req.user) },
      { $set: { read: true } },
      { new: true }
    );
    if (!note) return res.status(404).json({ message: "Notification not found" });
    res.json(note);
  } catch (err) {
    res.status(500).json({ message: "Failed to update notification" });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: userId(req.user), read: false },
      { $set: { read: true } }
    );
    res.json({ message: "All marked read" });
  } catch (err) {
    res.status(500).json({ message: "Failed to mark notifications read" });
  }
};
