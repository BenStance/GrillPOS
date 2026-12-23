import { createParamDecorator, ExecutionContext } from '@nestjs/common';
export const CurrentBusiness = createParamDecorator(
  (_d: unknown, c: ExecutionContext): string =>
    c.switchToHttp().getRequest<{ user: { businessId: string } }>().user
      .businessId,
);
