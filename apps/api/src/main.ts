import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
    rawBody: true,
  });

  // Versioned API: /api/v1/...
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // Global validation pipe — reject unknown fields, transform types
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,           // strip unknown fields
      forbidNonWhitelisted: true, // error on unknown fields
      transform: true,            // auto-transform to DTO types
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global response envelope: { data: T, error: null }
  app.useGlobalInterceptors(new TransformInterceptor());

  // Global error envelope: { data: null, error: { code, message } }
  app.useGlobalFilters(new HttpExceptionFilter());

  // CORS — comma-separated list of allowed web origins.
  // Reads CORS_ORIGINS if set, else APP_URL. Example:
  //   CORS_ORIGINS=https://zenvtu.com,https://www.zenvtu.com,http://zenvtu.com,http://www.zenvtu.com
  const allowedOrigins = (process.env.CORS_ORIGINS ?? process.env.APP_URL ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Action-Token',
      'X-Device-Id',
      'X-Device-Name',
    ],
  });

  // Swagger — dev/staging only
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('VTU Platform API')
      .setDescription('Nigerian VTU Platform — API Reference')
      .setVersion('1.0')
      .addBearerAuth()
      .addApiKey({ type: 'apiKey', name: 'Idempotency-Key', in: 'header' }, 'idempotency-key')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
    console.log('Swagger: http://localhost:4000/api/docs');
  }

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  console.log(`API running on http://localhost:${port}/api/v1`);
}

void bootstrap();
