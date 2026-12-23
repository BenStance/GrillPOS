import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useToast } from "@/components/ui/Toast";
import { categoriesApi } from "../api/categories.api";
import { productsApi } from "../api/products.api";
import { productKeys } from "../api/products.keys";
import { unitsApi } from "../api/units.api";
import { ProductForm } from "../components/ProductForm";
import type { ProductInput } from "../products.types";
export default function ProductEditPage() { const { id = "" } = useParams(); const navigate = useNavigate(); const client = useQueryClient(); const { showToast } = useToast(); const [error, setError] = useState(""); const product = useQuery({ queryKey: productKeys.detail(id), queryFn: () => productsApi.get(id), enabled: !!id }); const categories = useQuery({ queryKey: productKeys.categories, queryFn: () => categoriesApi.list() }); const units = useQuery({ queryKey: productKeys.units, queryFn: () => unitsApi.list() }); const mutation = useMutation({ mutationFn: async ({ payload, image }: { payload: ProductInput; image?: File }) => { await productsApi.update(id, payload); if (image) await productsApi.uploadImage(id, image); }, onSuccess: () => { showToast("Product updated", "success"); void client.invalidateQueries({ queryKey: productKeys.all }); navigate(`/products/${id}`); }, onError: (e: Error) => setError(e.message) }); if (product.isLoading || categories.isLoading || units.isLoading) return <LoadingScreen text="Loading product..." />; if (!product.data?.data) return null; return <div className="space-y-6 pb-8"><PageHeader title="Edit Product" subtitle={`Update ${product.data.data.name} and replace its image if needed.`} icon={<Pencil className="h-6 w-6" />} back backPath={`/products/${id}`} /><ProductForm product={product.data.data} categories={categories.data?.data ?? []} units={units.data?.data ?? []} submitting={mutation.isPending} error={error} onCancel={() => navigate(`/products/${id}`)} onSubmit={(payload, image) => { setError(""); mutation.mutate({ payload, image }); }} /></div>; }
