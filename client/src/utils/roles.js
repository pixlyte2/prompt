export const ASSIGNABLE_ROLES = [
  { value: "viewer", label: "Viewer" },
  { value: "content_manager", label: "Content Manager" },
  { value: "publisher", label: "Publisher" },
  { value: "admin", label: "Admin" },
  { value: "voice_over", label: "Voice Over" },
  { value: "voice_over_training", label: "Voice Over Training" },
];

export const ROLE_PRIORITY = {
  superadmin: 0,
  admin: 1,
  content_manager: 2,
  publisher: 3,
  voice_over: 4,
  voice_over_training: 5,
  viewer: 6,
};

export const ROLE_HOME = {
  admin: "/admin",
  content_manager: "/content/prompts",
  publisher: "/admin/publish",
  viewer: "/viewer",
  voice_over: "/admin/voice-over",
  voice_over_training: "/admin/voice-over",
  superadmin: "/superadmin",
};

export function normalizeRoles(input, fallback = "viewer") {
  let list = [];
  if (Array.isArray(input)) list = input;
  else if (typeof input === "string" && input.trim()) list = [input];

  const unique = [
    ...new Set(list.map((r) => String(r || "").trim()).filter(Boolean)),
  ];

  if (unique.length === 0) return [fallback];

  return unique.sort(
    (a, b) => (ROLE_PRIORITY[a] ?? 99) - (ROLE_PRIORITY[b] ?? 99)
  );
}

export function primaryRole(roles) {
  return normalizeRoles(roles)[0] || "viewer";
}

export function getRoleInfo(role) {
  switch (role) {
    case "content_manager":
      return { label: "Content Manager", color: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300" };
    case "publisher":
      return { label: "Publisher", color: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300" };
    case "admin":
      return { label: "Admin", color: "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300" };
    case "voice_over":
      return { label: "Voice Over", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300" };
    case "voice_over_training":
      return { label: "Voice Over Training", color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300" };
    case "superadmin":
      return { label: "Super Admin", color: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300" };
    default:
      return { label: "Viewer", color: "bg-gray-100 text-gray-700 dark:bg-gray-700/50 dark:text-gray-300" };
  }
}

/**
 * Resolve roles from a user object (supports legacy single `role`).
 * Prefer `role` when `roles` is only the schema default "viewer" but `role`
 * is a different privilege (Mongoose default trap on legacy docs).
 */
export function rolesFromUser(user) {
  if (!user) return [];

  const rolesArr = Array.isArray(user.roles) ? user.roles : [];
  const legacyRole =
    typeof user.role === "string" ? user.role.trim() : "";

  if (rolesArr.length === 0) {
    return legacyRole ? normalizeRoles([legacyRole]) : [];
  }

  const fromRoles = normalizeRoles(rolesArr);

  if (
    legacyRole &&
    fromRoles.length === 1 &&
    fromRoles[0] === "viewer" &&
    legacyRole !== "viewer"
  ) {
    return normalizeRoles([legacyRole, ...fromRoles]);
  }

  return fromRoles;
}
