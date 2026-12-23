import { Navigate } from "react-router-dom";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { getDashboardPath } from "@/app/router/route-access";

export default function DashboardEntryPage() {
  const { user } = useAuthContext();
  const destination = getDashboardPath(user);
  return destination === "/dashboard" ? (
    <Navigate to="/403" replace />
  ) : (
    <Navigate to={destination} replace />
  );
}
