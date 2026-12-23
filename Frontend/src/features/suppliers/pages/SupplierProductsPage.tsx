import { Navigate, useParams } from "react-router-dom";
export default function SupplierProductsPage() {
  const { id } = useParams();
  return <Navigate to={`/suppliers/${id ?? ""}`} replace />;
}
