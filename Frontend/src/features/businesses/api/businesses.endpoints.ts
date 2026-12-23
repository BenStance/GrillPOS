import { pathSegment } from "@/lib/api/client";

export const businessEndpoints = {
  register: "/businesses/register",
  onboard: "/businesses/onboard",
  list: "/businesses",
  current: "/businesses/current",
  byId: (id: string) => `/businesses/${pathSegment(id)}`,
  status: (id: string) => `/businesses/${pathSegment(id)}/status`,
  users: (id: string) => `/businesses/${pathSegment(id)}/users`,
  plans: "/subscription-plans",
  currentSubscription: "/subscriptions/current",
} as const;
