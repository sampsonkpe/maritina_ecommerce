import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

interface AdminRouteProps {
  children: ReactNode;
  superAdminOnly?: boolean;
}

export default function AdminRoute({
  children,
  superAdminOnly = false,
}: AdminRouteProps) {
  const { authenticated, user } = useAuth();

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!user?.is_staff) {
    return <Navigate to="/" replace />;
  }

  if (superAdminOnly && !user.is_superuser) {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}