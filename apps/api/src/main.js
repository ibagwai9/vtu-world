"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const app_module_1 = require("./app.module");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, {
        logger: ['error', 'warn', 'log'],
    });
    // Versioned API: /api/v1/...
    app.setGlobalPrefix('api');
    app.enableVersioning({
        type: common_1.VersioningType.URI,
        defaultVersion: '1',
    });
    // Global validation pipe — reject unknown fields, transform types
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true, // strip unknown fields
        forbidNonWhitelisted: true, // error on unknown fields
        transform: true, // auto-transform to DTO types
        transformOptions: { enableImplicitConversion: true },
    }));
    // CORS — web client origin
    app.enableCors({
        origin: process.env.APP_URL ?? 'http://localhost:3000',
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: [
            'Content-Type',
            'Authorization',
            'Idempotency-Key',
            'X-Action-Token',
        ],
    });
    // Swagger — dev/staging only
    if (process.env.NODE_ENV !== 'production') {
        const config = new swagger_1.DocumentBuilder()
            .setTitle('VTU Platform API')
            .setDescription('Nigerian VTU Platform — API Reference')
            .setVersion('1.0')
            .addBearerAuth()
            .addApiKey({ type: 'apiKey', name: 'Idempotency-Key', in: 'header' }, 'idempotency-key')
            .build();
        const document = swagger_1.SwaggerModule.createDocument(app, config);
        swagger_1.SwaggerModule.setup('api/docs', app, document);
        console.log('Swagger: http://localhost:4000/api/docs');
    }
    const port = process.env.PORT ?? 4000;
    await app.listen(port);
    console.log(`API running on http://localhost:${port}/api/v1`);
}
void bootstrap();
//# sourceMappingURL=main.js.map