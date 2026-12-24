import { Navigate } from "react-router-dom";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { getLoginDestination } from "@/app/router/route-access";
import { routes } from "@/app/router/routes";

export default function DashboardEntryPage() {
  const { user, branch } = useAuthContext();
  return <Navigate to={getLoginDestination(user, branch?.id, "/dashboard", routes)} replace />;
}
