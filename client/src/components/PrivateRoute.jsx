import { Navigate } from "react-router-dom";
import { getRoles } from "../utils/api";
import { primaryRole, ROLE_HOME } from "../utils/roles";

export default function PrivateRoute({ children, allowedRoles }) {
  const roles = getRoles();

  if (!roles.length) return <Navigate to="/login" replace />;
  if (!roles.some((r) => allowedRoles.includes(r))) {
    const home = ROLE_HOME[primaryRole(roles)];
    if (home) return <Navigate to={home} replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}
