import { pathSegment } from "@/lib/api/client";
export const subscriptionEndpoints = {
  publicPlans: "/subscription-plans/public",
  plans: "/subscription-plans",
  current: "/subscriptions/me",
  banks: "/subscriptions/bank-accounts",
  submit: "/subscriptions/payment-submissions",
  latest: "/subscriptions/payment-submissions/me/latest",
  platformPayments: "/platform/subscription-payments",
  platformPayment: (id: string) =>
    `/platform/subscription-payments/${pathSegment(id)}`,
} as const;
