import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useToast } from "@/components/ui/Toast";
import { categoriesApi } from "../api/categories.api";
import { productsApi } from "../api/products.api";
import { productKeys } from "../api/products.keys";
import { unitsApi } from "../api/units.api";
import { ProductForm } from "../components/ProductForm";
import type { ProductInput } from "../products.types";
export default function ProductCreatePage() { const navigate = useNavigate(); const client = useQueryClient(); const { showToast } = useToast(); const [error, setError] = useState(""); const categories = useQuery({ queryKey: productKeys.categories, queryFn: () => categoriesApi.list() }); const units = useQuery({ queryKey: productKeys.units, queryFn: () => unitsApi.list() }); const mutation = useMutation({ mutationFn: async ({ payload, image }: { payload: ProductInput; image?: File }) => { const created = await productsApi.create(payload); if (image) await productsApi.uploadImage(created.data.id, image); return created.data; }, onSuccess: (product) => { showToast("Product created", "success"); void client.invalidateQueries({ queryKey: productKeys.all }); navigate(`/products/${product.id}`); }, onError: (e: Error) => setError(e.message) }); if (categories.isLoading || units.isLoading) return <LoadingScreen text="Preparing product form..." />; return <div className="space-y-6 pb-8"><PageHeader title="Create Product" subtitle="Add an inventory item, ingredient, finished good or service." icon={<PackagePlus className="h-6 w-6" />} back backPath="/products" /><ProductForm categories={categories.data?.data ?? []} units={units.data?.data ?? []} submitting={mutation.isPending} error={error} onCancel={() => navigate("/products")} onSubmit={(payload, image) => { setError(""); mutation.mutate({ payload, image }); }} /></div>; }
