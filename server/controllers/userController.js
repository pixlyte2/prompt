const User = require("../models/user");
const bcrypt = require("bcryptjs");
const {
  ASSIGNABLE_ROLES,
  normalizeRoles,
  primaryRole,
  getUserRoles,
  roleQuery,
} = require("../utils/roles");

function parseRolesInput(body) {
  if (body.roles !== undefined) return normalizeRoles(body.roles);
  if (body.role !== undefined) return normalizeRoles([body.role]);
  return null;
}

function assertAssignable(roles) {
  if (!roles.length) return "At least one role is required";
  if (roles.some((r) => !ASSIGNABLE_ROLES.includes(r))) return "Invalid role";
  return null;
}

const createUser = async (req, res) => {
  try {
    const { name, email, password, active } = req.body;
    const roles = parseRolesInput(req.body) || ["viewer"];
    const invalid = assertAssignable(roles);
    if (invalid) return res.status(400).json({ message: invalid });

    const hash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hash,
      roles,
      role: primaryRole(roles),
      companyId: req.user.companyId,
      active: active !== false,
    });

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      roles: getUserRoles(user),
      active: user.active !== false,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const getUsers = async (req, res) => {
  const users = await User.find(
    { companyId: req.user.companyId },
    "-password"
  );
  res.json(
    users.map((u) => {
      const obj = u.toObject();
      obj.roles = getUserRoles(obj);
      obj.role = primaryRole(obj.roles);
      return obj;
    })
  );
};

const getContentManagers = async (req, res) => {
  try {
    const users = await User.find({
      companyId: req.user.companyId,
      ...roleQuery("content_manager"),
      // Legacy users predate the `active` field; absent means active.
      active: { $ne: false },
    })
      .select("name email")
      .sort({ name: 1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const deleteUser = async (req, res) => {
  await User.findOneAndDelete({
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  res.json({ message: "User deleted" });
};

const updateUser = async (req, res) => {
  try {
    const { name, email, password, active } = req.body;

    const user = await User.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const existingRoles = getUserRoles(user);
    if (existingRoles.includes("superadmin")) {
      return res.status(403).json({ message: "Cannot edit this account" });
    }

    if (name !== undefined) {
      const n = String(name).trim();
      if (!n) return res.status(400).json({ message: "Name is required" });
      user.name = n;
    }

    if (email !== undefined) {
      const e = String(email).trim();
      if (!e) return res.status(400).json({ message: "Email is required" });
      const dup = await User.findOne({ email: e, _id: { $ne: user._id } });
      if (dup) return res.status(400).json({ message: "Email already in use" });
      user.email = e;
    }

    const nextRoles = parseRolesInput(req.body);
    if (nextRoles && !existingRoles.includes("admin")) {
      const invalid = assertAssignable(nextRoles);
      if (invalid) return res.status(400).json({ message: invalid });
      user.roles = nextRoles;
      user.role = primaryRole(nextRoles);
    }

    if (password != null && String(password).trim()) {
      user.password = await bcrypt.hash(String(password).trim(), 10);
    }

    if (active !== undefined) {
      user.active = active !== false;
    }

    await user.save();

    const out = user.toObject();
    delete out.password;
    out.roles = getUserRoles(out);
    out.role = primaryRole(out.roles);
    res.json(out);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  createUser,
  getUsers,
  getContentManagers,
  deleteUser,
  updateUser,
};
