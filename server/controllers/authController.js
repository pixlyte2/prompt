const User = require("../models/user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const {
  getUserRoles,
  primaryRole,
  userHasAnyRole,
  normalizeRoles,
} = require("../utils/roles");

function authPayload(user) {
  const roles = getUserRoles(user);
  const role = primaryRole(roles);
  return {
    id: user._id || user.id,
    role,
    roles,
    companyId: user.companyId,
  };
}

/** Persist reconciled roles when legacy `role` and default `roles` disagree. */
async function migrateRolesOnRead(user) {
  const roles = getUserRoles(user);
  if (roles.length === 0) return roles;

  const role = primaryRole(roles);
  const storedRoles = normalizeRoles(
    Array.isArray(user.roles) ? user.roles : []
  );
  const sameRoles =
    storedRoles.length === roles.length &&
    storedRoles.every((r, i) => r === roles[i]);

  if (!sameRoles || user.role !== role) {
    user.roles = roles;
    user.role = role;
    try {
      await user.save();
    } catch (err) {
      console.warn("Role migrate-on-login failed:", err.message);
    }
  }

  return roles;
}

/**
 * 🔑 LOGIN (Admin / Content Manager / Viewer / …)
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log("Login attempt for:", email);

    const user = await User.findOne({ email });
    if (!user) {
      console.log("User not found:", email);
      return res.status(404).json({ message: "User not found" });
    }

    console.log(
      "User found:",
      user.email,
      "Roles:",
      getUserRoles(user).join(", ")
    );

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      console.log("Password mismatch for:", email);
      return res.status(401).json({ message: "Wrong password" });
    }

    if (user.active === false) {
      return res.status(403).json({ message: "Your account has been deactivated" });
    }

    if (userHasAnyRole(user, "superadmin")) {
      return res.status(403).json({ message: "Use superadmin login" });
    }

    await migrateRolesOnRead(user);

    const payload = authPayload(user);
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1d" });

    console.log("Login successful for:", email);

    res.json({
      token,
      role: payload.role,
      roles: payload.roles,
      companyId: user.companyId,
      name: user.name,
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: err.message });
  }
};

const refresh = async (req, res) => {
  try {
    const payload = {
      id: req.user.id,
      role: primaryRole(getUserRoles(req.user)),
      roles: getUserRoles(req.user),
      companyId: req.user.companyId,
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1d" });
    res.json({
      token,
      role: payload.role,
      roles: payload.roles,
      companyId: payload.companyId,
    });
  } catch (err) {
    console.error("Refresh token error:", err);
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  login,
  refresh,
};
