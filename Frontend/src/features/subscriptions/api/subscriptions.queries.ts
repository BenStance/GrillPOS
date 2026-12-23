import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { subscriptionsApi } from "./subscriptions.api";
import { subscriptionKeys } from "./subscriptions.keys";
export const usePublicPlans = () =>
  useQuery({
    queryKey: subscriptionKeys.publicPlans(),
    queryFn: () => subscriptionsApi.publicPlans().then((r) => r.data),
    staleTime: 5 * 60_000,
  });
export const useSubscription = () =>
  useQuery({
    queryKey: subscriptionKeys.current(),
    queryFn: () => subscriptionsApi.current().then((r) => r.data),
  });
export const useBankAccounts = () =>
  useQuery({
    queryKey: subscriptionKeys.banks(),
    queryFn: () => subscriptionsApi.bankAccounts().then((r) => r.data),
    staleTime: 5 * 60_000,
  });
export const useSubmitSubscriptionPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      payload: Parameters<typeof subscriptionsApi.submitPayment>[0],
    ) => subscriptionsApi.submitPayment(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: subscriptionKeys.all }),
  });
};
