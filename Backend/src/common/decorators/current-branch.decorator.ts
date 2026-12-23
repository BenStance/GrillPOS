import { createParamDecorator, ExecutionContext } from '@nestjs/common';
export const CurrentBranch = createParamDecorator(
  (_d: unknown, c: ExecutionContext): string | null =>
    c.switchToHttp().getRequest<{ user: { branchId: string | null } }>().user
      .branchId,
);
