import { AsyncLocalStorage } from 'node:async_hooks';
export interface RequestContext {
  requestId: string;
  correlationId: string;
  ipAddress?: string;
  userAgent?: string;
}
export const requestContext = new AsyncLocalStorage<RequestContext>();
