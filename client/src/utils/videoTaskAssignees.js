export const LEGACY_ASSIGNEE_EMAILS = {
  pooja: "pixlyt.e2@gmail.com",
  mahalakshmi: "mahalakshmi@gmail.com",
};

const PINK_PILL = "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300";
const PURPLE_PILL = "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300";
const GRAY_PILL = "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300";

let directory = [];

export function setAssigneeDirectory(users) {
  directory = Array.isArray(users) ? users : [];
}

export function getAssigneeDirectory() {
  return directory;
}

export function managersToOptions(users) {
  return (Array.isArray(users) ? users : []).map((u) => ({
    value: String(u._id),
    label: u.name || u.email || "User",
    email: String(u.email || "").toLowerCase(),
  }));
}

function findManager(key) {
  const k = String(key || "").trim();
  if (!k) return null;
  const byId = directory.find((u) => String(u._id) === k);
  if (byId) return byId;
  const slug = k.toLowerCase();
  const email = LEGACY_ASSIGNEE_EMAILS[slug];
  if (!email) return null;
  return directory.find((u) => String(u.email || "").toLowerCase() === email) || null;
}

export function getAssigneeDisplayName(key) {
  if (!key) return "";
  const user = findManager(key);
  if (user?.name) return user.name;
  const slug = String(key).toLowerCase();
  if (slug === "pooja") return "Pooja";
  if (slug === "mahalakshmi") return "Mahalakshmi";
  return String(key);
}

/** First four characters of the display name for assignee capsules, always caps. */
export function assigneeCapsuleLabel(key) {
  return String(getAssigneeDisplayName(key) || "").slice(0, 4).toUpperCase();
}

export function getAssigneeStyleKey(key) {
  const slug = String(key || "").toLowerCase();
  if (slug === "pooja" || slug === "mahalakshmi") return slug;
  const user = findManager(key);
  const email = String(user?.email || "").toLowerCase();
  if (email === LEGACY_ASSIGNEE_EMAILS.pooja) return "pooja";
  if (email === LEGACY_ASSIGNEE_EMAILS.mahalakshmi) return "mahalakshmi";
  return "other";
}

export function getAssigneePillClass(key) {
  const style = getAssigneeStyleKey(key);
  if (style === "pooja") return PINK_PILL;
  if (style === "mahalakshmi") return PURPLE_PILL;
  return GRAY_PILL;
}

export function resolveAssigneeIds(assignedTo) {
  const raw = Array.isArray(assignedTo) ? assignedTo : assignedTo ? [assignedTo] : [];
  const ids = raw
    .map((value) => {
      const user = findManager(value);
      return user ? String(user._id) : String(value || "");
    })
    .filter(Boolean);
  return ids.slice(0, 1);
}
