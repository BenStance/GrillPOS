import { Injectable, Logger, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { requestContext } from '../context/request-context.js';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(request: Request, response: Response, next: NextFunction) {
    const supplied = request.header('x-request-id');
    const validUuid = (value?: string) =>
      !!value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      );
    const requestId = validUuid(supplied) ? supplied! : randomUUID();
    const correlationHeader = request.header('x-correlation-id');
    const correlationId = validUuid(correlationHeader)
      ? correlationHeader!
      : requestId;
    response.setHeader('X-Request-ID', requestId);
    const startedAt = process.hrtime.bigint();
    const address = request.ip || request.socket.remoteAddress || '-';
    // Do not log query strings: reset tokens and other secrets may be carried in them.
    const path = request.originalUrl.split('?', 1)[0];
    const label = `${request.method} ${path}`;

    if (process.env.HTTP_REQUEST_LOGGING !== 'false') {
      this.logger.log(`--> ${label} requestId=${requestId} ip=${address}`);
    }

    response.on('finish', () => {
      const durationMs =
        Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      if (process.env.HTTP_REQUEST_LOGGING !== 'false') {
        this.logger.log(
          `<-- ${label} ${response.statusCode} ${durationMs.toFixed(1)}ms requestId=${requestId}`,
        );
      }
    });
    response.on('close', () => {
      if (
        process.env.HTTP_REQUEST_LOGGING !== 'false' &&
        !response.writableEnded
      ) {
        const durationMs =
          Number(process.hrtime.bigint() - startedAt) / 1_000_000;
        this.logger.warn(
          `<-- ${label} ABORTED ${durationMs.toFixed(1)}ms requestId=${requestId}`,
        );
      }
    });
    requestContext.run(
      {
        requestId,
        correlationId,
        ipAddress: request.ip || request.socket.remoteAddress,
        userAgent: request.header('user-agent'),
      },
      next,
    );
  }
}
