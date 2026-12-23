export const subscriptionKeys = {
  all: ["subscriptions"] as const,
  plans: () => [...subscriptionKeys.all, "plans"] as const,
  publicPlans: () => [...subscriptionKeys.all, "public-plans"] as const,
  current: () => [...subscriptionKeys.all, "current"] as const,
  access: () => [...subscriptionKeys.all, "access"] as const,
  banks: () => [...subscriptionKeys.all, "banks"] as const,
  latestPayment: () => [...subscriptionKeys.all, "latest-payment"] as const,
  platformPayments: () =>
    [...subscriptionKeys.all, "platform-payments"] as const,
};
