import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { ApiResponseInterceptor } from './common/interceptors/api-response.interceptor.js';

const configuredCorsOrigins = () =>
  new Set(
    (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

const isPrivateDevelopmentOrigin = (origin: string) => {
  if (process.env.NODE_ENV === 'production') return false;
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.port !== '5173')
      return false;
    if (['localhost', '127.0.0.1', '::1'].includes(url.hostname)) return true;
    return (
      /^10\./.test(url.hostname) ||
      /^192\.168\./.test(url.hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname)
    );
  } catch {
    return false;
  }
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const prefix = process.env.API_PREFIX ?? 'api';
  const port = Number(process.env.PORT ?? 3000);
  app.setGlobalPrefix(prefix);
  app.use(helmet());
  app.use(cookieParser());
  const allowedOrigins = configuredCorsOrigins();
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      // Requests without an Origin header are server-to-server/local tools.
      if (
        !origin ||
        allowedOrigins.has(origin) ||
        isPrivateDevelopmentOrigin(origin)
      ) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin is not allowed by CORS'), false);
    },
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  const config = new DocumentBuilder()
    .setTitle('Bar & Grill POS API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(app, config),
  );
  await app.listen(port, '0.0.0.0');
  Logger.log(`API running at http://127.0.0.1:${port}/${prefix}`, 'Bootstrap');
  Logger.log(
    `Swagger running at http://127.0.0.1:${port}/api/docs`,
    'Bootstrap',
  );
}
await bootstrap();
