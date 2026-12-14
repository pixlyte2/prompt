const ALL_ROLES = [
  "superadmin",
  "admin",
  "content_manager",
  "publisher",
  "viewer",
  "voice_over",
  "voice_over_training",
];

const ASSIGNABLE_ROLES = [
  "admin",
  "content_manager",
  "publisher",
  "viewer",
  "voice_over",
  "voice_over_training",
];

/** Lower number = higher privilege (used for primary role / home redirect). */
const ROLE_PRIORITY = {
  superadmin: 0,
  admin: 1,
  content_manager: 2,
  publisher: 3,
  voice_over: 4,
  voice_over_training: 5,
  viewer: 6,
};

function normalizeRoles(input, fallbackRole = "viewer") {
  let list = [];
  if (Array.isArray(input)) {
    list = input;
  } else if (typeof input === "string" && input.trim()) {
    list = [input];
  }

  const unique = [
    ...new Set(
      list
        .map((r) => String(r || "").trim())
        .filter((r) => ALL_ROLES.includes(r))
    ),
  ];

  if (unique.length === 0) {
    return ALL_ROLES.includes(fallbackRole) ? [fallbackRole] : ["viewer"];
  }

  return unique.sort(
    (a, b) => (ROLE_PRIORITY[a] ?? 99) - (ROLE_PRIORITY[b] ?? 99)
  );
}

function primaryRole(roles) {
  const normalized = normalizeRoles(roles);
  return normalized[0] || "viewer";
}

/**
 * Resolve roles from a user doc or JWT payload (supports legacy single `role`).
 *
 * Legacy docs often store only `role` (e.g. "admin"). Mongoose then applies the
 * schema default `roles: ["viewer"]` in-memory, which must not override `role`.
 */
function getUserRoles(userLike) {
  if (!userLike) return [];

  const rolesArr = Array.isArray(userLike.roles) ? userLike.roles : [];
  const legacyRole =
    typeof userLike.role === "string" ? userLike.role.trim() : "";

  if (rolesArr.length === 0) {
    return legacyRole ? normalizeRoles([legacyRole]) : [];
  }

  const fromRoles = normalizeRoles(rolesArr);

  // Schema-default trap: roles is viewer-only but role is a real privilege.
  if (
    legacyRole &&
    ALL_ROLES.includes(legacyRole) &&
    fromRoles.length === 1 &&
    fromRoles[0] === "viewer" &&
    legacyRole !== "viewer"
  ) {
    return normalizeRoles([legacyRole, ...fromRoles]);
  }

  return fromRoles;
}

function userHasAnyRole(userLike, ...allowed) {
  const flat = allowed.flat();
  const roles = getUserRoles(userLike);
  return roles.some((r) => flat.includes(r));
}

/** Mongo filter: user has any of the given roles (roles[] or legacy role). */
function roleQuery(...wanted) {
  const list = wanted.flat().filter(Boolean);
  return {
    $or: [{ roles: { $in: list } }, { role: { $in: list } }],
  };
}

module.exports = {
  ALL_ROLES,
  ASSIGNABLE_ROLES,
  ROLE_PRIORITY,
  normalizeRoles,
  primaryRole,
  getUserRoles,
  userHasAnyRole,
  roleQuery,
};
