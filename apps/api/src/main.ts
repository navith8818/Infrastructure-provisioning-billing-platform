import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';


async function bootstrap() {
  const app = await NestFactory.create(AppModule);

   // 1. Helmet — sets secure HTTP headers (XSS, clickjacking, MIME sniffing)
  app.use(helmet());

  // 2. Cookie Parser — needed for reading refresh token from HttpOnly cookies
  app.use(cookieParser());

  // 3. Global Validation Pipe — validates & sanitizes ALL incoming request bodies
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,            // Strip any properties NOT in the DTO
      forbidNonWhitelisted: true, // Throw error if unknown properties are sent
      transform: true,            // Auto-transform payloads to DTO class instances
    }),
  );

  // Enable CORS before listening
  app.enableCors({
    origin: [
      process.env.CORS_ORIGIN_ADMIN,
      process.env.CORS_ORIGIN_CUSTOMER,
      process.env.CORS_ORIGIN_WEBSITE,
    ].filter(Boolean) as string[],

    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true, // Allow cookies/headers
  });

  await app.listen(process.env.PORT ?? 4000);
}
await bootstrap();
