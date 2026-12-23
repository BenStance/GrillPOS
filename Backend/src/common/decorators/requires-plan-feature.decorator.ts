import { SetMetadata } from '@nestjs/common';

export const PLAN_FEATURE_KEY = 'requiredPlanFeature';
export const RequiresPlanFeature = (feature: string) =>
  SetMetadata(PLAN_FEATURE_KEY, feature);
