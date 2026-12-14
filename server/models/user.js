const mongoose = require("mongoose");
const { ALL_ROLES, primaryRole, getUserRoles } = require("../utils/roles");

const userSchema = new mongoose.Schema(
  {
    name: String,
    email: { type: String, unique: true },
    password: String,
    /** @deprecated Prefer `roles`. Kept in sync as the primary (highest-privilege) role. */
    role: {
      type: String,
      enum: ALL_ROLES,
      default: "viewer",
    },
    roles: {
      type: [{ type: String, enum: ALL_ROLES }],
      default: ["viewer"],
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      // required: true
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

userSchema.pre("validate", function syncRoles() {
  const normalized = getUserRoles(this);
  const final = normalized.length > 0 ? normalized : ["viewer"];
  this.roles = final;
  this.role = primaryRole(final);
});

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
