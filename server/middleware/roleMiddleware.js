const { getUserRoles } = require("../utils/roles");

const allowRoles = (...roles) => {
  return (req, res, next) => {
    const userRoles = getUserRoles(req.user);
    const allowed = roles.flat();
    if (!userRoles.some((r) => allowed.includes(r))) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
};

module.exports = allowRoles;
