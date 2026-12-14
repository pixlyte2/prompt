import { Navigate } from "react-router-dom";
import { getRoles } from "../utils/api";
import { primaryRole, ROLE_HOME } from "../utils/roles";

export default function PrivateRoute({ children, allowedRoles }) {
  const token = localStorage.getItem("token");
  const roles = getRoles();

  if (!token || !roles.length) return <Navigate to="/login" />;
  if (!roles.some((r) => allowedRoles.includes(r))) {
    const home = ROLE_HOME[primaryRole(roles)];
    return <Navigate to={home || "/login"} />;
  }

  return children;
}
